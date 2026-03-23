// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./GhostBuffer.sol";
import "./interfaces/IUnderwriterPool.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";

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
    mapping(address => uint256) public principal;
    
    uint256 public deployedFunds;
    address public override recourseStrategy;
    address[] public collateralAssets;
    mapping(address => bool) public isCollateralAsset;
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

    IVat public immutable vat;
    ISpotter public immutable spotter;
    bytes32 public constant ILK = "ETH-A";

    constructor(address _manager, address _asset, address _vat, address _spotter) {
        require(_manager != address(0), "Invalid manager");
        require(_asset != address(0), "Invalid asset");
        manager = _manager;
        asset = IERC20(_asset);
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
    }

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

    /**
     * @dev Users burn shares to withdraw asset. Fails if insufficient liquid assets.
     */
    function withdraw(uint256 _shares) external nonReentrant {
        require(_shares > 0 && shares[msg.sender] >= _shares, "Invalid shares");
        
        uint256 currentTAssets = totalAssets();
        uint256 amountToReturn = (_shares * currentTAssets) / totalShares;
        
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
    }

    function getAccruedFees(address user) external view override returns (uint256) {
        if (totalShares == 0) return 0;
        uint256 currentValue = (shares[user] * totalAssets()) / totalShares;
        uint256 userPrincipal = principal[user];
        return currentValue > userPrincipal ? currentValue - userPrincipal : 0;
    }

    /**
     * @dev Manager sets pricing parameters for instant liquidity.
     */
    function setPricingParams(
        uint256 _baseRate, 
        uint256 _durationRate,
        uint256 _poolAPR,
        uint256 _optimalUtilization,
        uint256 _surgeAPR,
        address _recourseStrategy
    ) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_baseRate, _durationRate, _poolAPR, _optimalUtilization, _surgeAPR);
        recourseStrategy = _recourseStrategy;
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
        uint256 currentTAssets = totalAssets();
        uint256 utilization = (currentTAssets == 0) ? 0 : (deployedFunds * 10000) / currentTAssets;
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
        address buffer,
        address bot, 
        uint256 amount, 
        uint256 collateralAmount, 
        address collateralAsset,
        uint256 collateralPrice
    ) external override nonReentrant {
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

        uint256 toReclaim = amount >= botDebtReward ? amount - botDebtReward : 0;
        if (toReclaim > bufferBalances[msg.sender]) toReclaim = bufferBalances[msg.sender];

        deployedFunds -= toReclaim;
        bufferBalances[msg.sender] -= toReclaim;

        if (collateralAmount > 0 && collateralAsset != address(0) && !isCollateralAsset[collateralAsset]) {
            isCollateralAsset[collateralAsset] = true;
            collateralAssets.push(collateralAsset);
        }

        emit Reclaimed(msg.sender, amount);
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
}
