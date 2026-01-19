// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./interfaces/IComet.sol";

contract CompoundProtectionContract {
    struct GhostBuffer {
        uint256 totalDeposited;
        uint256 totalUsed;
        uint256 usageCount;
    }

    IComet public immutable comet;
    address public immutable user;
    address public immutable collateralAsset;
    uint256 public immutable targetHF; // e.g. 1.1 * 1e18

    mapping(address => GhostBuffer) public ghostBuffers;

    event Protected(uint256 hfBefore, uint256 hfAfter, uint256 amountInjected);
    event BufferDeposited(address asset, uint256 amount);

    constructor(
        address _comet,
        address _user,
        address _collateralAsset,
        uint256 _targetHF
    ) {
        comet = IComet(_comet);
        user = _user;
        collateralAsset = _collateralAsset;
        targetHF = _targetHF;
    }

    function deposit(uint256 amount) external payable {
        // Compound III typically works with ERC20 collateral (WETH, WBTC, etc.)
        require(msg.value == 0, "No ETH deposits supported directly");
        IERC20(collateralAsset).transferFrom(msg.sender, address(this), amount);
        ghostBuffers[collateralAsset].totalDeposited += amount;
        emit BufferDeposited(collateralAsset, amount);
    }

    function protect() external {
        uint256 currentHF = getHealthFactor();
        
        if (currentHF < targetHF) {
            // targetHF = (currentCollateralValue + injectedValue) / debtValue
            // injectedValue = (targetHF * debtValue) - currentCollateralValue
            
            (uint256 currentCollateralValue, uint256 debtValue) = getPositionValues();
            if (debtValue == 0) return;

            uint256 neededCollateralValue = (targetHF * debtValue) / 1e18;
            if (neededCollateralValue <= currentCollateralValue) return; // Should not happen if currentHF < targetHF

            uint256 valueToTopup = neededCollateralValue - currentCollateralValue;
            
            // Convert value to asset amount
            uint256 price = comet.getPrice(comet.baseTokenPriceFeed()); // Base is USDC priced in USD?
            // Actually Comet getPrice returns price of and asset in USD (with 8 decimals if mainnet/base)
            // Weighting factor (liquidationFactor) is needed.
            
            (, address priceFeed, uint64 scale, , uint64 liquidateCollateralFactor, , ) = comet.getAssetInfoBySymbol("ETH"); 
            // Simplified: Assuming collateralAsset is ETH for this snippet or we look it up.
            // Let's make it generic.
            
            uint256 assetPrice = comet.getPrice(priceFeed);
            
            // Value = amount * price * factor / scale
            // amount = Value * scale / (price * factor)
            
            uint256 assetsToTopup = (valueToTopup * scale) / (assetPrice * liquidateCollateralFactor / 1e18);

            // Cap at 1/3 of totalDeposited
            uint256 cap = ghostBuffers[collateralAsset].totalDeposited / 3;
            if (assetsToTopup > cap) {
                assetsToTopup = cap;
            }

            uint256 available = ghostBuffers[collateralAsset].totalDeposited - ghostBuffers[collateralAsset].totalUsed;
            if (assetsToTopup > 0 && available >= assetsToTopup) {
                IERC20(collateralAsset).approve(address(comet), assetsToTopup);
                comet.supplyTo(user, collateralAsset, assetsToTopup);

                ghostBuffers[collateralAsset].totalUsed += assetsToTopup;
                ghostBuffers[collateralAsset].usageCount += 1;

                emit Protected(currentHF, getHealthFactor(), assetsToTopup);
            }
        }
    }

    function getHealthFactor() public view returns (uint256) {
        (uint256 collateralValue, uint256 debtValue) = getPositionValues();
        if (debtValue == 0) return type(uint256).max;
        return (collateralValue * 1e18) / debtValue;
    }

    function getPositionValues() public view returns (uint256 collateralValue, uint256 debtValue) {
        (int104 principal, ) = comet.userBasic(user);
        if (principal >= 0) {
            debtValue = 0;
        } else {
            // Comet principal is scaled by 1e6 for USDC (base token decimals)
            debtValue = uint256(uint104(-principal));
        }

        uint8 numAssets = comet.numAssets();
        collateralValue = 0;
        for (uint8 i = 0; i < numAssets; i++) {
            (address asset, address priceFeed, uint64 scale, , uint64 liquidateCollateralFactor, , ) = comet.getAssetInfo(i);
            (uint128 balance, ) = comet.userCollateral(user, asset);
            
            if (balance > 0) {
                uint256 price = comet.getPrice(priceFeed);
                // Value (6 decimals for USDC) = balance * price * factor / (asset_scale * factor_scale)
                // Comet getPrice returns USD with 8 decimals.
                // Factors are 1e18.
                // We want to return values in USDC (6 decimals) or similar base logic.
                // Let's keep it consistent: both values in Comet's "base" units (USD 8 decimals or 6 decimals debt).
                
                uint256 val = (uint256(balance) * price * liquidateCollateralFactor) / (uint256(scale) * 1e18);
                collateralValue += val;
            }
        }
    }

    receive() external payable {}
}
