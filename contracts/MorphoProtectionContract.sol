// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./interfaces/IMorpho.sol";

contract MorphoProtectionContract {
    struct GhostBuffer {
        uint256 totalDeposited;
        uint256 totalUsed;
        uint256 usageCount;
    }

    IMorpho public immutable morpho;
    MarketParams public marketParams;
    bytes32 public immutable marketId;
    
    address public immutable user;
    uint256 public immutable targetLtv; // e.g. 8000 for 80% (scaled by 1e4 for precision, or just use 1e18?)
    // Let's use 1e18 for consistency with Morpho's LLTV
    uint256 public immutable targetHF; // e.g. 1.1 * 1e18

    mapping(address => GhostBuffer) public ghostBuffers;

    constructor(
        address _morpho,
        address _user,
        MarketParams memory _params,
        uint256 _targetHF
    ) {
        morpho = IMorpho(_morpho);
        user = _user;
        marketParams = _params;
        targetHF = _targetHF;
        
        marketId = keccak256(abi.encode(_params));
    }

    function deposit(uint256 amount) external payable {
        address collateralToken = marketParams.collateralToken;
        if (collateralToken == address(0)) { // Should probably not be 0 for cbETH, but let's handle ETH just in case
            require(msg.value == amount, "Incorrect ETH amount");
        } else {
            require(msg.value == 0, "ETH sent for ERC20 deposit");
            IERC20(collateralToken).transferFrom(msg.sender, address(this), amount);
        }
        ghostBuffers[collateralToken].totalDeposited += amount;
    }

    function protect() external {
        Position memory pos = morpho.position(marketId, user);
        if (pos.borrowShares == 0) return;

        // Get virtual debt
        Market memory market = morpho.market(marketId);
        uint256 totalBorrowAssets = market.totalBorrowAssets;
        uint256 totalBorrowShares = market.totalBorrowShares;
        
        uint256 debt = totalBorrowShares == 0 ? 0 : (pos.borrowShares * totalBorrowAssets) / totalBorrowShares;
        if (debt == 0) return;

        uint256 price = IMorphoOracle(marketParams.oracle).price();
        
        // HF = (Collateral * Price * LLTV) / (Debt * 1e36)
        // Note: Morpho's LLTV is already factored into the liquidation logic. 
        // A position is liquidatable if Debt > Collateral * Price * LLTV / 1e36 / 1e18
        // Or simplified: HF = (Collateral * Price * LLTV) / (Debt * 1e36 * 1e18)
        
        // Let's use the definition: HF = (Collateral * Price * LLTV) / (Debt * 1e54)
        // If HF < 1e18, it's liquidatable.
        
        uint256 collateralValue = (pos.collateral * price) / 1e36;
        uint256 currentHF = (collateralValue * marketParams.lltv) / debt;

        if (currentHF < targetHF) {
            // Calculate how much collateral is needed to reach targetHF
            // targetHF = ( (pos.collateral + injected) * Price * LLTV ) / (Debt * 1e54)
            // Or targetHF = (newCollateralValue * LLTV) / (Debt * 1e18)
            // newCollateralValueSum = (targetHF * Debt) / LLTV
            // valueToTopup = newCollateralValueSum - collateralValue
            
            uint256 neededCollateralValue = (targetHF * debt) / marketParams.lltv;
            uint256 valueToTopup = neededCollateralValue > collateralValue ? neededCollateralValue - collateralValue : 0;
            
            if (valueToTopup == 0) return;
            
            uint256 assetsToTopup = (valueToTopup * 1e36) / price;

            // Cap at 1/3 of totalDeposited as a safety measure
            address collateralToken = marketParams.collateralToken;
            uint256 cap = ghostBuffers[collateralToken].totalDeposited / 3;
            if (assetsToTopup > cap) {
                assetsToTopup = cap;
            }

            uint256 available = ghostBuffers[collateralToken].totalDeposited - ghostBuffers[collateralToken].totalUsed;
            if (assetsToTopup > 0 && available >= assetsToTopup) {
                // Approve Morpho if needed
                IERC20(collateralToken).approve(address(morpho), assetsToTopup);
                
                // Supply on behalf of user
                morpho.supplyCollateral(marketParams, assetsToTopup, user, "");
                
                ghostBuffers[collateralToken].totalUsed += assetsToTopup;
                ghostBuffers[collateralToken].usageCount += 1;
            }
        }
    }

    function getPositionInfo() external view returns (uint256 collateral, uint256 debt, uint256 hf) {
        Position memory pos = morpho.position(marketId, user);
        Market memory market = morpho.market(marketId);
        
        debt = market.totalBorrowShares == 0 ? 0 : (pos.borrowShares * market.totalBorrowAssets) / market.totalBorrowShares;
        collateral = pos.collateral;
        
        if (debt == 0) {
            hf = type(uint256).max;
        } else {
            uint256 price = IMorphoOracle(marketParams.oracle).price();
            uint256 collateralValue = (pos.collateral * price) / 1e36;
            hf = (collateralValue * marketParams.lltv) / debt;
        }
    }

    receive() external payable {}
}
