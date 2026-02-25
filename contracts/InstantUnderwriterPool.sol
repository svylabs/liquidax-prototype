// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./GhostBuffer.sol";
 
interface IProtocolTreasury {
    function collectFee(address ghostBuffer, uint256 duration) external;
}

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
    address public protocolTreasury;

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
        uint256 _surgeAPR,
        address _protocolTreasury
    ) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_baseRate, _durationRate, _poolAPR, _optimalUtilization, _surgeAPR);
        protocolTreasury = _protocolTreasury;
        emit PricingParamsUpdated(_baseRate, _durationRate, _poolAPR);
    }

    // --- Instant Liquidity Offer ---
    function requestLiquidity(uint256 collateral, uint256 duration, address buffer) external {
        require(collateral > 0 && duration > 0, "Invalid params");
        require(buffer != address(0), "Invalid buffer");

        // 0. Collect protocol fee from GhostBuffer
        if (protocolTreasury != address(0)) {
            IProtocolTreasury(protocolTreasury).collectFee(buffer, duration);
        }

        uint256 premium = getPrice(collateral, duration);
        
        // Premium is paid in Asset (e.g. DAI/WETH)
        asset.transferFrom(msg.sender, address(this), premium);
        
        require(asset.balanceOf(address(this)) >= collateral, "Insufficient pool liquidity");
        
        // Deploy collateral to GhostBuffer
        bufferBalances[buffer] += collateral;
        deployedFunds += collateral;
        
        asset.approve(buffer, collateral);
        GhostBuffer(payable(buffer)).deposit(collateral);

        // If strategy is OneShot, execute protection immediately
        if (GhostBuffer(payable(buffer)).strategy() == GhostBuffer.Strategy.OneShot) {
            // In Maker context, this calls MakerProtectionContract.protect()
            (bool success, ) = buffer.call(abi.encodeWithSignature("protect()"));
            // We ignore success/failure for now as it's a best-effort immediate action
        }
        
        // Distribute premium to stakers
        distributePremium(premium);
        emit InstantLiquidity(msg.sender, buffer, collateral, duration, premium);
    }

    /**
     * @dev Calculates the precise amount needed to survive N drops between HF 1.10 and 1.15.
     * Logic: Injection = (0.05 * Debt) / (Price * LTV_Threshold).
     */
    function calculateSurvivalBuffer(
        uint256 _debt, 
        uint256 _price, // Ray (27 decimals)
        uint256 _ltvThreshold, // Basis points (e.g. 8000)
        uint256 _drops,
        bool _isInjection
    ) public pure returns (uint256 totalNeeded) {
        uint256 remainingDebt = _debt;
        uint256 currentPrice = _price;
        
        for (uint256 i = 0; i < _drops; i++) {
            if (_isInjection) {
                // Injection = (0.05 * Debt) / (Price * LTV_Threshold)
                // Debt is Wad(18), Price is Ray(27), LTV is Basis Points(10000 = 1.0)
                // Result should be Wad(18).
                // Formula: (Debt * 0.05) / (Price * LTV / 1e27)
                // (Debt * 500 * 1e27) / (currentPrice * _ltvThreshold)
                if (currentPrice == 0 || _ltvThreshold == 0) return 0;
                uint256 injection = (_debt * 500 * 1e27) / (currentPrice * _ltvThreshold);
                totalNeeded += injection;
            } else {
                // Each drop requires repaying ~4.35% of remaining debt to restore HF from 1.10 to 1.15
                uint256 injection = (remainingDebt * 5) / 115;
                totalNeeded += injection;
                remainingDebt -= injection;
            }
            // Price drops by 10% each drop for next calculation if needed
            currentPrice = (currentPrice * 90) / 100;
        }
    }

    // --- Pricing Function ---
    /**
     * @dev Returns the Underwriter Premium in Asset (e.g. DAI).
     * Protocol Fees (ETH) are handled at setup time via gbufr-setup.
     */
    function getPrice(uint256 amount, uint256 duration) public view returns (uint256) {
        PricingParams memory p = pricingParams;

        // 1. Calculate Applicable APR
        uint256 utilization = (totalAssets() == 0) ? 0 : (deployedFunds * 10000) / totalAssets();
        uint256 effectiveAPR = p.poolAPR;
        
        if (utilization > p.optimalUtilization) {
            // Apply surge multiplier (scaled by 10000)
            effectiveAPR = (effectiveAPR * p.surgeAPR) / 10000;
        }

        // 2. Underwriter Premium = (Amount * APR * Duration) / (365 days * 10000)
        uint256 underwriterPremium = (amount * effectiveAPR * duration) / (365 days * 10000);
        
        return underwriterPremium;
    }

    // --- Premium Distribution ---
    function distributePremium(uint256 amount) internal {
        // For simplicity, add to pool balance (pro-rata for stakers on withdrawal)
        // More complex logic can be added for instant distribution
        emit PremiumDistributed(amount);
    }

    receive() external payable {}
}
