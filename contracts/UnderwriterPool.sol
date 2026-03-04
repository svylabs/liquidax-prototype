// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./GhostBuffer.sol";
import "./interfaces/IUnderwriterPool.sol";

/**
 * @title UnderwriterPool
 * @dev Pooled capital for underwriting GhostBuffers, managed by a professional underwriter.
 * Uses a share-based system for pro-rata distribution of premiums.
 */
contract UnderwriterPool is ReentrancyGuard, IUnderwriterPool {
    address public immutable manager;
    IERC20 public immutable asset;
    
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

    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event Deployed(address indexed buffer, uint256 amount);
    event Reclaimed(address indexed buffer, uint256 amount);
    event PremiumCollected(address indexed buffer, uint256 amount);
    event PricingParamsUpdated(uint256 baseRate, uint256 durationRate, uint256 poolAPR);

    constructor(address _manager, address _asset) {
        require(_manager != address(0), "Invalid manager");
        require(_asset != address(0), "Invalid asset");
        manager = _manager;
        asset = IERC20(_asset);
    }

    /**
     * @dev Returns the total assets managed by the pool (liquid + deployed).
     */
    function totalAssets() public view returns (uint256) {
        return asset.balanceOf(address(this)) + deployedFunds;
    }

    /**
     * @dev Users deposit asset to get shares.
     */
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

    /**
     * @dev Users burn shares to withdraw asset. Fails if insufficient liquid assets.
     */
    function withdraw(uint256 _shares) external nonReentrant {
        require(_shares > 0 && shares[msg.sender] >= _shares, "Invalid shares");
        
        uint256 amountToReturn = (_shares * totalAssets()) / totalShares;
        require(asset.balanceOf(address(this)) >= amountToReturn, "Insufficient liquidity");
        
        shares[msg.sender] -= _shares;
        totalShares -= _shares;
        
        asset.transfer(msg.sender, amountToReturn);
        
        emit Unstaked(msg.sender, amountToReturn, _shares);
    }

    /**
     * @dev Manager sets pricing parameters for instant liquidity.
     */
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

    /**
     * @dev Calculates the precise amount needed to survive N drops between HF 1.10 and 1.15.
     * Logic: Injection = (0.05 * Debt) / (Price * LTV_Threshold).
     */
    function calculateSurvivalBuffer(
        uint256 _debt, 
        uint256 _price, 
        uint256 _ltvThreshold, 
        uint256 _drops
    ) public pure returns (uint256 totalNeeded) {
        uint256 currentPrice = _price;
        // Each drop is a price decline of (1.10 / 1.15)
        for (uint256 i = 0; i < _drops; i++) {
            currentPrice = (currentPrice * 110) / 115;
            // Math: (0.05 * Debt) / (currentPrice * ltvThreshold / 10000)
            uint256 injection = (_debt * 500 * 1e18) / (currentPrice * _ltvThreshold);
            totalNeeded += injection;
        }
    }

    /**
     * @dev Calculates premium for a given buffer amount and duration.
     * Incorporates Utilization Surge and Health Factor Risk.
     */
    function getPrice(uint256 _amount, uint256 _duration) public view returns (uint256) {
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
        uint256 protocolFee = (p.durationRate * _duration);

        // Underwriter Premium = (Amount * APR * Duration) / (365 days * 10000)
        uint256 underwriterPremium = (_amount * effectiveAPR * _duration) / (365 days * 10000);
        
        return p.baseRate + protocolFee + underwriterPremium;
    }

    /**
     * @dev Borrower buys instant protection for an existing GhostBuffer (e.g., MakerProtectionContract).
     * Pool funds it immediately.
     */
    function fundProtection(address _buffer, uint256 _amount) external nonReentrant {
        // Collect premium (borrower must approve pool)
        // For simplicity in this demo, we'll assume the premium calculation is handled or fixed.
        // Actually, let's keep the pricing logic if possible.
        GhostBuffer buffer = GhostBuffer(payable(_buffer));
        require(buffer.borrower() == msg.sender, "Only borrower can buy protection");
        require(buffer.minimumBuffer() == _amount, "Amount mismatch");
        require(!buffer.isActivated(), "Buffer already active");

        uint256 price = getPrice(_amount, buffer.protectionDuration());
        asset.transferFrom(msg.sender, address(this), price);
        
        require(asset.balanceOf(address(this)) >= _amount, "Insufficient pool liquidity");

        bufferBalances[_buffer] = _amount;
        deployedFunds += _amount;

        asset.approve(_buffer, _amount);
        buffer.deposit(_amount);

        emit Deployed(_buffer, _amount);
    }

    /**
     * @dev Manager deploys pool funds to a GhostBuffer manually.
     */
    function deploy(address _buffer, uint256 _amount) external nonReentrant {
        require(msg.sender == manager, "Only manager");
        require(asset.balanceOf(address(this)) >= _amount, "Insufficient pool balance");
        
        bufferBalances[_buffer] += _amount;
        deployedFunds += _amount;
        
        asset.approve(_buffer, _amount);
        GhostBuffer(payable(_buffer)).deposit(_amount);
        
        emit Deployed(_buffer, _amount);
    }

    /**
     * @dev Reclaims funds from a failed GhostBuffer ("Kill" event).
     */
    function reclaim(address _buffer) external nonReentrant {
        uint256 initialBalance = asset.balanceOf(address(this));
        GhostBuffer(payable(_buffer)).withdraw();
        uint256 regained = asset.balanceOf(address(this)) - initialBalance;
        
        require(regained > 0, "No funds reclaimed");
        
        if (regained > bufferBalances[_buffer]) {
            deployedFunds -= bufferBalances[_buffer];
            bufferBalances[_buffer] = 0;
        } else {
            deployedFunds -= regained;
            bufferBalances[_buffer] -= regained;
        }
        
        emit Reclaimed(_buffer, regained);
    }

    /**
     * @dev Collects premium from an activated GhostBuffer.
     */
    function claimPremium(address _buffer) external nonReentrant {
        uint256 initialBalance = asset.balanceOf(address(this));
        GhostBuffer(payable(_buffer)).claimPremium();
        uint256 collected = asset.balanceOf(address(this)) - initialBalance;
        
        require(collected > 0, "No premium collected");
        
        emit PremiumCollected(_buffer, collected);
    }

    /**
     * @dev Reclaims funds from an emergency recovery event and distributes bot reward.
     */
    function distributeRecovery(
        address bot, 
        uint256 amount, 
        uint256 collateralAmount, 
        address collateralAsset,
        uint256 collateralPrice
    ) external override nonReentrant {
        // 1. Calculate Total Value in primary asset units
        uint256 colValue = (collateralAmount * collateralPrice) / 1e27;
        uint256 totalValue = amount + colValue;

        // 2. Bot gets 0.5% of totalValue. (5/1000)
        uint256 botRewardValue = (totalValue * 5) / 1000;
        
        uint256 botDebtReward = 0;
        uint256 botColReward = 0;

        // Try to pay bot in collateral first
        if (collateralAmount > 0) {
            botColReward = (botRewardValue * 1e27) / collateralPrice;
            if (botColReward > collateralAmount) botColReward = collateralAmount;
            
            // Collect collateral from msg.sender (MPC)
            if (collateralAsset == address(0)) {
                // ETH: already handled if sent, but here we assume transferFrom if it was WETH.
                // If it's pure ETH, MPC should have sent it.
            } else {
                IERC20(collateralAsset).transferFrom(msg.sender, address(this), collateralAmount);
                // Pay bot
                if (botColReward > 0) {
                    IERC20(collateralAsset).transfer(bot, botColReward);
                }
            }
        }

        // Collect primary asset from msg.sender (MPC)
        if (amount > 0) {
            asset.transferFrom(msg.sender, address(this), amount);
        }

        // If bot reward still remains (col wasn't enough), pay from asset
        uint256 botRewardValueInCol = (botColReward * collateralPrice) / 1e27;
        if (botRewardValueInCol < botRewardValue) {
            botDebtReward = botRewardValue - botRewardValueInCol;
            if (botDebtReward > amount) botDebtReward = amount;
            if (botDebtReward > 0) {
                asset.transfer(bot, botDebtReward);
            }
        }

        // 3. Accounting
        // The pool "gained" (amount - botDebtReward) of primary asset
        // and (collateralAmount - botColReward) of collateral asset.
        
        // We decrement deployedFunds by the amount of primary asset that actually came back to pool
        uint256 netAssetRecovered = amount >= botDebtReward ? amount - botDebtReward : 0;
        
        uint256 toReclaim = netAssetRecovered;
        if (toReclaim > bufferBalances[msg.sender]) {
            toReclaim = bufferBalances[msg.sender];
        }

        deployedFunds -= toReclaim;
        bufferBalances[msg.sender] -= toReclaim;

        emit Reclaimed(msg.sender, amount);
    }

    receive() external payable {}
}
