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
    mapping(address => uint256) public principal;
    uint256 public deployedFunds;
    address public override recourseStrategy;
    address[] public collateralAssets;
    mapping(address => bool) public isCollateralAsset;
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
    event FeesWithdrawn(address indexed user, uint256 amount, uint256 sharesBurned);
    event StakeWithdrawn(address indexed user, uint256 amount, uint256 sharesBurned);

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
    function _deposit(address user, uint256 amount) internal {
        require(amount > 0, "Cannot deposit 0");
        uint256 currentAssets = totalAssets();
        asset.transferFrom(user, address(this), amount);
        uint256 sharesToMint;
        if (totalShares == 0) {
            sharesToMint = amount;
        } else {
            sharesToMint = (amount * totalShares) / currentAssets;
        }
        shares[user] += sharesToMint;
        totalShares += sharesToMint;
        principal[user] += amount;
        emit Staked(user, amount, sharesToMint);
    }

    function deposit(uint256 amount) external nonReentrant {
        _deposit(msg.sender, amount);
    }

    function depositStake(uint256 amount) external override {
        _deposit(msg.sender, amount);
    }

    function withdraw(uint256 _shares) external nonReentrant {
        require(_shares > 0 && shares[msg.sender] >= _shares, "Invalid shares");
        
        uint256 currentTAssets = totalAssets();
        uint256 amountToReturn = (_shares * currentTAssets) / totalShares;
        
        // Ensure we have enough LIQUID base asset if they expect the whole amount in base?
        // Wait, the user said "multi-asset" so we give them pro-rata of everything.
        
        uint256 userSharesBefore = shares[msg.sender];
        shares[msg.sender] -= _shares;
        totalShares -= _shares;

        _multiAssetTransfer(msg.sender, _shares, totalShares + _shares);

        principal[msg.sender] = (principal[msg.sender] * shares[msg.sender]) / userSharesBefore;

        emit Unstaked(msg.sender, amountToReturn, _shares);
    }

    function withdrawFees() external override nonReentrant {
        uint256 currentAssets = totalAssets();
        uint256 userShares = shares[msg.sender];
        require(totalShares > 0, "No shares in pool");
        uint256 currentValue = (userShares * currentAssets) / totalShares;
        uint256 userPrincipal = principal[msg.sender];
        
        require(currentValue > userPrincipal, "No fees accrued");
        uint256 feesValue = currentValue - userPrincipal;
        
        uint256 sharesToBurn = (feesValue * totalShares) / currentAssets;
        if (sharesToBurn > userShares) sharesToBurn = userShares;

        _multiAssetTransfer(msg.sender, sharesToBurn, totalShares);
        
        shares[msg.sender] -= sharesToBurn;
        totalShares -= sharesToBurn;
        
        emit FeesWithdrawn(msg.sender, feesValue, sharesToBurn);
    }

    function withdrawStake(uint256 _amount) external override nonReentrant {
        uint256 currentAssets = totalAssets();
        uint256 userShares = shares[msg.sender];
        require(totalShares > 0, "No shares in pool");
        uint256 currentValue = (userShares * currentAssets) / totalShares;
        uint256 userPrincipal = principal[msg.sender];
        
        uint256 maxStakeWithdraw = currentValue < userPrincipal ? currentValue : userPrincipal;
        uint256 toWithdraw = _amount > maxStakeWithdraw ? maxStakeWithdraw : _amount;
        require(toWithdraw > 0, "Nothing to withdraw");

        uint256 sharesToBurn = (toWithdraw * totalShares) / currentAssets;
        if (sharesToBurn > userShares) sharesToBurn = userShares;

        _multiAssetTransfer(msg.sender, sharesToBurn, totalShares);
        
        if (currentValue >= userPrincipal) {
            principal[msg.sender] -= toWithdraw;
        } else {
            principal[msg.sender] -= (toWithdraw * userPrincipal) / currentValue;
        }

        shares[msg.sender] -= sharesToBurn;
        totalShares -= sharesToBurn;
        
        emit StakeWithdrawn(msg.sender, toWithdraw, sharesToBurn);
    }

    function getAccruedFees(address user) external view override returns (uint256) {
        if (totalShares == 0) return 0;
        uint256 currentValue = (shares[user] * totalAssets()) / totalShares;
        uint256 userPrincipal = principal[user];
        return currentValue > userPrincipal ? currentValue - userPrincipal : 0;
    }

    function totalAssets() public view returns (uint256) {
        uint256 totalValue = asset.balanceOf(address(this)) + deployedFunds;
        
        // Add value of all collateral assets using Maker price
        if (collateralAssets.length > 0) {
            (, , uint256 spot, , ) = vat.ilks(ILK);
            for (uint256 i = 0; i < collateralAssets.length; i++) {
                uint256 bal = IERC20(collateralAssets[i]).balanceOf(address(this));
                totalValue += (bal * spot) / 1e27;
            }
        }
        
        return totalValue;
    }

    function setPricingParams(
        uint256 _poolAPR,
        uint256 _optimalUtilization,
        uint256 _surgeAPR,
        address _protocolTreasury,
        address _recourseStrategy
    ) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_poolAPR, _optimalUtilization, _surgeAPR);
        protocolTreasury = _protocolTreasury;
        recourseStrategy = _recourseStrategy;
        emit PricingParamsUpdated(_poolAPR);
    }

    // --- Instant Liquidity Offer ---
    /**
     * @dev Request liquidity for a vault. 
     * Now collects both underwriter premium (Asset) and protocol fee (ETH) in one call.
     */
    function requestLiquidity(uint256 collateral, uint256 duration, uint256 drops, address buffer) external payable {
        (uint256 fee, uint256 premium) = getPrice(collateral, duration);
        
        // 1. Push Protocol Fee (ETH) to Treasury
        if (protocolTreasury != address(0) && fee > 0) {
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

    function _multiAssetTransfer(address to, uint256 _shares, uint256 _totalShares) internal {
        if (_shares == 0 || _totalShares == 0) return;
        
        // 1. Primary Asset
        uint256 liquidBase = asset.balanceOf(address(this));
        uint256 baseAmount = (liquidBase * _shares) / _totalShares;
        if (baseAmount > 0) {
            asset.transfer(to, baseAmount);
        }

        // 2. All Collateral Assets
        for (uint256 i = 0; i < collateralAssets.length; i++) {
            address col = collateralAssets[i];
            uint256 liquidCol = IERC20(col).balanceOf(address(this));
            uint256 colAmount = (liquidCol * _shares) / _totalShares;
            if (colAmount > 0) {
                IERC20(col).transfer(to, colAmount);
            }
        }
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
                if (gov == address(0)) {
                   protocolFee = 0.01 ether;
                } else {
                    try IProtocolGovernance(gov).calculateFee(duration) returns (uint256 f) {
                        protocolFee = f;
                    } catch {
                        protocolFee = 0.01 ether; // Fallback
                    }
                }
            } catch {
                protocolFee = 0.01 ether; // Fallback
            }
        }

        // 2. Calculate Underwriter Premium (Asset)
        PricingParams memory p = pricingParams;
        uint256 tAssets = totalAssets();
        uint256 utilization = (tAssets == 0) ? 0 : (deployedFunds * 10000) / tAssets;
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
        uint256 botRewardValue = ((amount + (collateralAmount * collateralPrice / 1e27)) * 5) / 1000;
        uint256 botColReward = (botRewardValue * 1e27) / collateralPrice;
        if (botColReward > collateralAmount) botColReward = collateralAmount;

        if (collateralAmount > 0) {
            if (collateralAsset != address(0)) {
                IERC20(collateralAsset).transferFrom(buffer, address(this), collateralAmount);
                if (botColReward > 0) IERC20(collateralAsset).transfer(bot, botColReward);
            }
        }
        if (amount > 0) asset.transferFrom(buffer, address(this), amount);

        uint256 botDebtReward = 0;
        if ((botColReward * collateralPrice / 1e27) < botRewardValue) {
            botDebtReward = botRewardValue - (botColReward * collateralPrice / 1e27);
            if (botDebtReward > amount) botDebtReward = amount;
            if (botDebtReward > 0) asset.transfer(bot, botDebtReward);
        }

        uint256 toReclaim = (collateralAsset == address(asset)) 
            ? (collateralAmount > botColReward ? collateralAmount - botColReward : 0)
            : (amount > botDebtReward ? amount - botDebtReward : 0);
        
        if (toReclaim > bufferBalances[buffer]) toReclaim = bufferBalances[buffer];
        if (toReclaim > deployedFunds) toReclaim = deployedFunds;

        deployedFunds -= toReclaim;
        bufferBalances[buffer] -= toReclaim;

        if (collateralAmount > 0 && collateralAsset != address(0) && !isCollateralAsset[collateralAsset]) {
            isCollateralAsset[collateralAsset] = true;
            collateralAssets.push(collateralAsset);
        }

        emit RecoveryDistributed(
            buffer,
            bot,
            amount,
            collateralAmount,
            botRewardValue,
            0 
        );
    }
 
    receive() external payable {}
}
