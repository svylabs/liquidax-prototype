// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./GhostBuffer.sol";
import "./interfaces/IUnderwriterPool.sol";
import "hardhat/console.sol";
 
interface IProtocolTreasury {
    function collectFee(address ghostBuffer, uint256 duration, uint256 drops) external payable;
    function governance() external view returns (address);
}

interface IProtocolGovernance {
    function calculateFee(uint256 duration) external view returns (uint256);
}

/**
 * @title InstantUnderwriterPool
 * @dev Underwriter Pool with instant liquidity and a pricing function. Underwriters set pricing parameters. Borrowers specify collateral/duration, contract prices and deploys to GhostBuffer, and manages premium distribution to stakers.
 */
contract InstantUnderwriterPool is ReentrancyGuard, IUnderwriterPool {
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
    address public protocolTreasury; // Now acts as Treasury + Governance link

    // --- Pricing Parameters ---
    struct PricingParams {
        uint256 poolAPR;            // Underwriter APR (basis points, e.g. 1500 = 15%)
        uint256 optimalUtilization; // Kink point (e.g. 8000 for 80%)
        uint256 surgeAPR;           // APR multiplier after kink (e.g. 20000 = 2x)
    }
    PricingParams public pricingParams;

    // --- Events ---
    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event InstantLiquidity(address indexed borrower, address indexed buffer, uint256 amount, uint256 duration, uint256 price);
    event PricingParamsUpdated(uint256 poolAPR);
    event PremiumDistributed(uint256 amount);

    event DebugLog(string message, uint256 value);
    event DebugLogAddr(string message, address value);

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
        uint256 _poolAPR,
        uint256 _optimalUtilization,
        uint256 _surgeAPR,
        address _protocolTreasury
    ) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_poolAPR, _optimalUtilization, _surgeAPR);
        protocolTreasury = _protocolTreasury;
        emit PricingParamsUpdated(_poolAPR);
    }

    // --- Instant Liquidity Offer ---
    /**
     * @dev Request liquidity for a vault. 
     * Now collects both underwriter premium (Asset) and protocol fee (ETH) in one call.
     */
    function requestLiquidity(uint256 collateral, uint256 duration, uint256 drops, address buffer) external payable {
        console.log("Pool: requestLiquidity for", buffer);
        console.log("Pool: collateral", collateral);
        console.log("Pool: duration", duration);
        console.log("Pool: msg.value", msg.value);

        (uint256 fee, uint256 premium) = getPrice(collateral, duration);
        console.log("Pool: getPrice fee", fee);
        console.log("Pool: getPrice premium", premium);
        
        // 1. Push Protocol Fee (ETH) to Treasury
        if (protocolTreasury != address(0) && fee > 0) {
            console.log("Pool: pushing to treasury", protocolTreasury);
            IProtocolTreasury(protocolTreasury).collectFee{value: fee}(buffer, duration, drops);
        }

        // 2. Collect Underwriter Premium (Asset - e.g. DAI/WETH)
        asset.transferFrom(msg.sender, address(this), premium);
        
        require(asset.balanceOf(address(this)) >= collateral, "Insufficient pool liquidity");
        
        // Deploy collateral to GhostBuffer
        bufferBalances[buffer] += collateral;
        deployedFunds += collateral;
        
        asset.approve(buffer, collateral);
        GhostBuffer(payable(buffer)).deposit(collateral);

        // If strategy is OneShot, execute protection immediately
        if (GhostBuffer(payable(buffer)).strategy() == GhostBuffer.Strategy.OneShot) {
            (bool success, ) = buffer.call(abi.encodeWithSignature("protect()"));
            // Best-effort immediate action
        }
        
        distributePremium(premium);
        emit InstantLiquidity(msg.sender, buffer, collateral, duration, premium);
    }

    function calculateSurvivalBuffer(
        uint256 _debt, 
        uint256 _price, 
        uint256 _ltvThreshold, 
        uint256 _drops,
        bool _isInjection
    ) public pure returns (uint256 totalNeeded) {
        uint256 remainingDebt = _debt;
        uint256 currentPrice = _price;
        
        for (uint256 i = 0; i < _drops; i++) {
            if (_isInjection) {
                if (currentPrice == 0 || _ltvThreshold == 0) return 0;
                uint256 injection = (_debt * 500 * 1e27) / (currentPrice * _ltvThreshold);
                totalNeeded += injection;
            } else {
                uint256 injection = (remainingDebt * 5) / 115;
                totalNeeded += injection;
                remainingDebt -= injection;
            }
            currentPrice = (currentPrice * 90) / 100;
        }
    }

    // --- Pricing Function ---
    /**
     * @dev Returns (protocolFeeETH, underwriterPremiumAsset).
     */
    function getPrice(uint256 amount, uint256 duration) public view returns (uint256 protocolFee, uint256 underwriterPremium) {
        // 1. Calculate Protocol Fee (ETH) via Treasury/Governance link
        if (protocolTreasury != address(0)) {
            try IProtocolTreasury(protocolTreasury).governance() returns (address gov) {
                try IProtocolGovernance(gov).calculateFee(duration) returns (uint256 f) {
                    protocolFee = f;
                } catch {
                    protocolFee = 0.01 ether; // Fallback
                }
            } catch {
                protocolFee = 0.01 ether; // Fallback
            }
        }

        // 2. Calculate Underwriter Premium (Asset)
        PricingParams memory p = pricingParams;
        uint256 utilization = (totalAssets() == 0) ? 0 : (deployedFunds * 10000) / totalAssets();
        uint256 effectiveAPR = p.poolAPR;
        
        if (utilization > p.optimalUtilization) {
            effectiveAPR = (effectiveAPR * p.surgeAPR) / 10000;
        }

        underwriterPremium = (amount * effectiveAPR * duration) / (365 days * 10000);
    }

    function distributePremium(uint256 amount) internal {
        emit PremiumDistributed(amount);
    }

    /**
     * @dev Reclaims funds from an emergency recovery event and distributes bot reward.
     */
    function distributeRecovery(
        address buffer,
        address bot, 
        uint256 amount, 
        uint256 collateralAmount, 
        address collateralAsset,
        uint256 collateralPrice
    ) external override {
        emit DebugLog("Pool: distributeRecovery entered", 0);
        emit DebugLog("Pool: amount (debt)", amount);
        emit DebugLog("Pool: collateralAmount", collateralAmount);
        emit DebugLogAddr("Pool: collateralAsset", collateralAsset);

        // 1. Calculate Total Value
        uint256 colValue = (collateralAmount * collateralPrice) / 1e27;
        uint256 totalValue = amount + colValue;
        emit DebugLog("Pool: totalValue", totalValue);

        // 2. Bot gets 0.5% (5/1000)
        uint256 botRewardValue = (totalValue * 5) / 1000;
        emit DebugLog("Pool: botRewardValue", botRewardValue);
        
        uint256 botDebtReward = 0;
        uint256 botColReward = 0;

        if (collateralAmount > 0) {
            botColReward = (botRewardValue * 1e27) / collateralPrice;
            if (botColReward > collateralAmount) botColReward = collateralAmount;
            emit DebugLog("Pool: botColReward", botColReward);
            
            if (collateralAsset != address(0)) {
                emit DebugLogAddr("Pool: calling transferFrom collateralAsset", collateralAsset);
                IERC20(collateralAsset).transferFrom(buffer, address(this), collateralAmount);
                if (botColReward > 0) {
                    emit DebugLog("Pool: transferring botColReward", botColReward);
                    IERC20(collateralAsset).transfer(bot, botColReward);
                }
            } else {
                emit DebugLog("Pool: collateralAsset IS native ETH/0x0 - skipping pull for now", 0);
                // TODO: Handle native ETH pull if needed?
            }
        }

        if (amount > 0) {
            emit DebugLog("Pool: calling transferFrom asset (debt)", amount);
            asset.transferFrom(buffer, address(this), amount);
        }

        uint256 botRewardValueInCol = (botColReward * collateralPrice) / 1e27;
        if (botRewardValueInCol < botRewardValue) {
            botDebtReward = botRewardValue - botRewardValueInCol;
            if (botDebtReward > amount) botDebtReward = amount;
            if (botDebtReward > 0) {
                emit DebugLog("Pool: transferring botDebtReward", botDebtReward);
                asset.transfer(bot, botDebtReward);
            }
        }

        // 3. Accounting
        // If collateral is the base asset (CollateralInjection), we use it for accounting
        uint256 netAssetRecovered = 0;
        if (collateralAsset == address(asset)) {
            netAssetRecovered = collateralAmount > botColReward ? collateralAmount - botColReward : 0;
        } else {
            netAssetRecovered = amount > botDebtReward ? amount - botDebtReward : 0;
        }
        
        emit DebugLog("Pool: netAssetRecovered", netAssetRecovered);
        
        uint256 toReclaim = netAssetRecovered;
        if (toReclaim > bufferBalances[buffer]) {
            toReclaim = bufferBalances[buffer];
        }

        if (toReclaim > deployedFunds) {
            emit DebugLog("Pool: WARNING toReclaim > deployedFunds", toReclaim);
            toReclaim = deployedFunds;
        }

        deployedFunds -= toReclaim;
        bufferBalances[buffer] -= toReclaim;

        // Calculate netProfit:
        // For CollateralInjection: (collateralValue - botRewardValue) - (toReclaim * price)
        // For RepayDebt: (amountRecovered + colValue - botRewardValue) - toReclaim
        uint256 recoveredValue = amount + colValue;
        uint256 totalCost = (collateralAsset == address(asset)) ? (toReclaim * collateralPrice / 1e27) : toReclaim;
        uint256 netProfit = recoveredValue > (botRewardValue + totalCost) ? recoveredValue - (botRewardValue + totalCost) : 0;

        emit RecoveryDistributed(
            buffer,
            bot,
            amount,
            collateralAmount,
            botRewardValue,
            netProfit
        );

        emit DebugLog("Pool: distributeRecovery done", 0);
    }
 
    receive() external payable {}
}
