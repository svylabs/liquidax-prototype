// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../interfaces/IRecoveryStrategy.sol";
import "../MakerProtectionContract.sol";
import "../interfaces/IUnderwriterPool.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "hardhat/console.sol";

/**
 * @title SimpleDiscountRecoveryStrategy
 * @dev Reclaims debt first, then takes collateral at a 1% discount.
 * 0.5% goes to the bot as a reward, 0.5% stays in the pool as profit.
 */
contract SimpleDiscountRecoveryStrategy is IRecoveryStrategy {
    function recover(
        address buffer, 
        uint256 collateralAvailable, 
        uint256 debtReclaimable, 
        uint256 collateralPrice,
        bytes calldata data
    ) external override returns (uint256 amountRecovered) {
        MakerProtectionContract mpc = MakerProtectionContract(payable(buffer));
        
        uint256 totalDeficit = mpc.totalUsed();
        if (totalDeficit == 0) return 0;

        uint256 recoveredSoFar = 0;

        // 1. Borrow back debt (if repay model used)
        if (debtReclaimable > 0) {
            uint256 toBorrow = debtReclaimable > totalDeficit ? totalDeficit : debtReclaimable;
            mpc.reclaimDebtTo(address(mpc), toBorrow);
            recoveredSoFar += toBorrow;
        }

        // 2. Take collateral at a total 1% discount if still have deficit
        if (recoveredSoFar < totalDeficit && collateralAvailable > 0) {
            uint256 remainingDeficit = totalDeficit - recoveredSoFar;
            
            // value = amount * price * 0.99
            // amount = (value * 1e27) / (price * 0.99)
            // Using basis points (99/100)
            uint256 collateralNeeded = (remainingDeficit * 1e27 * 100) / (collateralPrice * 99);

            uint256 collateralToTake = collateralNeeded > collateralAvailable ? collateralAvailable : collateralNeeded;
            
            mpc.reclaimCollateralTo(address(mpc), collateralToTake);
            
            uint256 collateralValue = (collateralToTake * collateralPrice) / 1e27;
            recoveredSoFar += collateralValue;
        }

        return recoveredSoFar;
    }

    function distributeRecoveredAmounts(
        address buffer,
        address bot,
        uint256 totalDebtRecovered,
        address debtToken,
        uint256 totalCollateralRecovered,
        address collateralToken
    ) external override {
        MakerProtectionContract mpc = MakerProtectionContract(payable(buffer));
        address underwriterPool = mpc.underwriterPool();

        // 1. Approvals: allow the pool to pull assets from MPC
        if (totalDebtRecovered > 0) {
            mpc.approveUnderwriterPool(debtToken, totalDebtRecovered);
        }
        if (totalCollateralRecovered > 0 && collateralToken != address(0)) {
            mpc.approveUnderwriterPool(collateralToken, totalCollateralRecovered);
        }

        // 2. Fetch price for the pool's calculation
        uint256 price = mpc.getCurrentPrice(mpc.cdpManager().ilks(mpc.cdpId()));

        // 3. Let the pool handle distribution and accounting
        IUnderwriterPool(underwriterPool).distributeRecovery(
            bot,
            totalDebtRecovered,
            totalCollateralRecovered,
            collateralToken,
            price
        );
    }
}
