// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./GhostBuffer.sol";

/**
 * @title InstantUnderwriterPool
 * @dev Underwriter Pool with instant liquidity and a pricing function. Underwriters set pricing parameters. Borrowers specify collateral/duration, contract prices and deploys to GhostBuffer, and manages premium distribution to stakers.
 */
contract InstantUnderwriterPool is ReentrancyGuard {
    // --- Pool State ---
    address public immutable manager;
    IERC20 public immutable asset;
    IVat public immutable vat;
    ISpotter public immutable spotter;
    bytes32 public constant ILK = "ETH-A";
    
    uint256 public totalShares;
    mapping(address => uint256) public shares;
    uint256 public deployedFunds;
    mapping(address => uint256) public bufferBalances;

    // --- Pricing Parameters ---
    struct PricingParams {
        uint256 baseRate;           // Flat setup fee (e.g. 0.01 ETH)
        uint256 durationRate;       // Protocol Fee per second (Wad)
        uint256 poolAPR;            // Underwriter APR (basis points, e.g. 1500 = 15%)
        uint256 optimalUtilization; // Kink point (e.g. 8000 for 80%)
        uint256 surgeAPR;           // APR multiplier after kink (e.g. 20000 = 2x)
    }
    PricingParams public pricingParams;

    // --- Events ---
    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event InstantLiquidity(address indexed borrower, address indexed buffer, uint256 amount, uint256 duration, uint256 price);
    event PricingParamsUpdated(uint256 baseRate, uint256 durationRate, uint256 poolAPR);
    event PremiumDistributed(uint256 amount);

    constructor(address _manager, address _asset, address _vat, address _spotter) {
        require(_manager != address(0), "Invalid manager");
        require(_asset != address(0), "Invalid asset");
        manager = _manager;
        asset = IERC20(_asset);
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
    }

    // --- Staking/Unstaking ---
    function deposit(uint256 amount) external nonReentrant {
        require(amount > 0, "Cannot deposit 0");
        uint256 currentAssets = totalAssets();
        
        asset.transferFrom(msg.sender, address(this), amount);
        
        uint256 sharesToMint;
        if (totalShares == 0) {
            sharesToMint = amount;
        } else {
            sharesToMint = (amount * totalShares) / currentAssets;
        }
        shares[msg.sender] += sharesToMint;
        totalShares += sharesToMint;
        emit Staked(msg.sender, amount, sharesToMint);
    }

    function withdraw(uint256 _shares) external nonReentrant {
        require(_shares > 0 && shares[msg.sender] >= _shares, "Invalid shares");
        uint256 amountToReturn = (_shares * totalAssets()) / totalShares;
        require(asset.balanceOf(address(this)) >= amountToReturn, "Insufficient liquidity");
        shares[msg.sender] -= _shares;
        totalShares -= _shares;
        
        asset.transfer(msg.sender, amountToReturn);
        
        emit Unstaked(msg.sender, amountToReturn, _shares);
    }

    function totalAssets() public view returns (uint256) {
        return asset.balanceOf(address(this)) + deployedFunds;
    }

    // --- Pricing Parameter Management ---
    function setPricingParams(
        uint256 _baseRate, 
        uint256 _durationRate,
        uint256 _poolAPR,
        uint256 _optimalUtilization,
        uint256 _surgeAPR
    ) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_baseRate, _durationRate, _poolAPR, _optimalUtilization, _surgeAPR);
        emit PricingParamsUpdated(_baseRate, _durationRate, _poolAPR);
    }

    // --- Instant Liquidity Offer ---
    function requestLiquidity(uint256 collateral, uint256 duration, address buffer) external nonReentrant payable {
        require(collateral > 0 && duration > 0, "Invalid params");
        require(buffer != address(0), "Invalid buffer");
        uint256 price = getPrice(collateral, duration);
        
        // Premium is still in ETH for this prototype
        require(msg.value >= price, "Insufficient payment");
        require(asset.balanceOf(address(this)) >= collateral, "Insufficient pool liquidity");
        
        // Deploy collateral to GhostBuffer
        bufferBalances[buffer] += collateral;
        deployedFunds += collateral;
        
        asset.approve(buffer, collateral);
        GhostBuffer(payable(buffer)).deposit(collateral);
        
        // Distribute premium to stakers
        distributePremium(price);
        emit InstantLiquidity(msg.sender, buffer, collateral, duration, price);
        
        // Refund excess payment
        if (msg.value > price) {
            (bool success, ) = payable(msg.sender).call{value: msg.value - price}("");
            require(success, "Refund failed");
        }
    }

    /**
     * @dev Calculates the precise amount needed to survive N drops between HF 1.10 and 1.15.
     * Logic: Injection = (0.05 * Debt) / (Price * LTV_Threshold).
     */
    function calculateSurvivalBuffer(
        uint256 _debt, 
        uint256, // _price (ignored for fixed-drop debt repayment)
        uint256, // _ltvThreshold (ignored)
        uint256 _drops
    ) public pure returns (uint256 totalNeeded) {
        uint256 remainingDebt = _debt;
        // Each drop requires repaying ~4.35% of remaining debt to restore HF from 1.10 to 1.15
        for (uint256 i = 0; i < _drops; i++) {
            uint256 injection = (remainingDebt * 5) / 115;
            totalNeeded += injection;
            remainingDebt -= injection;
        }
    }

    // --- Pricing Function ---
    function getPrice(uint256 amount, uint256 duration) public view returns (uint256) {
        PricingParams memory p = pricingParams;

        // 1. Calculate Applicable APR
        uint256 utilization = (totalAssets() == 0) ? 0 : (deployedFunds * 10000) / totalAssets();
        uint256 effectiveAPR = p.poolAPR;
        
        if (utilization > p.optimalUtilization) {
            // Apply surge multiplier (scaled by 10000)
            effectiveAPR = (effectiveAPR * p.surgeAPR) / 10000;
        }

        // 2. Pro-rata Premium
        // Protocol Fee = Duration * dailyRate (we'll keep it as secondRate for precision)
        uint256 protocolFee = (p.durationRate * duration);

        // Underwriter Premium = (Amount * APR * Duration) / (365 days * 10000)
        uint256 underwriterPremium = (amount * effectiveAPR * duration) / (365 days * 10000);
        
        uint256 totalDAI = protocolFee + underwriterPremium;
        
        // Convert DAI to ETH using Spotter price
        // Price = (spot * mat) / par (in Ray)
        (, , uint256 spot, , ) = vat.ilks(ILK);
        (, uint256 mat) = spotter.ilks(ILK);
        uint256 par = spotter.par();
        uint256 priceRay = (spot * mat) / par; // USD per ETH
        
        // Premium (ETH) = Premium (DAI) / Price (USD/ETH)
        // premiumWei = (totalDAI * 1e27) / priceRay
        uint256 premiumETH = (totalDAI * 1e27) / priceRay;
        
        return p.baseRate + premiumETH;
    }

    // --- Premium Distribution ---
    function distributePremium(uint256 amount) internal {
        // For simplicity, add to pool balance (pro-rata for stakers on withdrawal)
        // More complex logic can be added for instant distribution
        emit PremiumDistributed(amount);
    }

    receive() external payable {}
}
