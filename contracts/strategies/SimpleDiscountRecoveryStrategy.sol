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
    event DebugLog(string message, uint256 value);
    event DebugLogAddr(string message, address value);

    function recover(
        address buffer, 
        uint256 collateralAvailable, 
        uint256 debtReclaimable, 
        uint256 collateralPrice,
        bytes calldata data
    ) external override returns (uint256 amountRecovered) {
        emit DebugLog("Strategy: recover entered", 0);
        MakerProtectionContract mpc = MakerProtectionContract(payable(buffer));
        
        uint256 totalDeficit = mpc.totalUsed();
        emit DebugLog("Strategy: totalDeficit", totalDeficit);
        if (totalDeficit == 0) return 0;

        uint256 recoveredSoFar = 0;

        // 1. Take collateral at a total 1% discount first
        if (collateralAvailable > 0) {
            uint256 remainingDeficit = totalDeficit;
            
            uint256 collateralNeeded;
            if (uint(mpc.mechanism()) == 0) { // CollateralInjection
                collateralNeeded = (remainingDeficit * 100) / 99;
            } else {
                collateralNeeded = (remainingDeficit * 1e27 * 100) / (collateralPrice * 99);
            }
            
            uint256 collateralToTake = collateralNeeded > collateralAvailable ? collateralAvailable : collateralNeeded;
            emit DebugLog("Strategy: collateralToTake", collateralToTake);
            
            emit DebugLog("Strategy: calling mpc.reclaimCollateralTo", 0);
            mpc.reclaimCollateralTo(address(mpc), collateralToTake);
            emit DebugLog("Strategy: mpc.reclaimCollateralTo returned", 0);
            
            uint256 collateralValue;
            if (uint(mpc.mechanism()) == 0) {
                // If the deficit is in collateral, recovered value is exactly the collateral taken
                // Wait, if we take at a discount, the recovered amount to offset deficit is less?
                // collateralToTake is taken. It offsets (collateralToTake * 99 / 100) of deficit.
                collateralValue = (collateralToTake * 99) / 100; 
            } else {
                collateralValue = (collateralToTake * collateralPrice) / 1e27;
                // Wait, previously it didn't apply the 99% discount to the recoveredSoFar!
            }
            
            recoveredSoFar += collateralValue;
        }

        // 2. Borrow back remaining debt if possible and if repay model used
        if (debtReclaimable > 0 && recoveredSoFar < totalDeficit) {
            uint256 remainingDeficit = totalDeficit - recoveredSoFar;
            uint256 toBorrow = debtReclaimable > remainingDeficit ? remainingDeficit : debtReclaimable;
            
            // This might still revert if vault is too stressed, but we already got the collateral.
            try mpc.reclaimDebtTo(address(mpc), toBorrow) {
                recoveredSoFar += toBorrow;
            } catch {
                // Ignore debt reclamation if vault is not safe enough
            }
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
        emit DebugLog("Strategy: distributeRecoveredAmounts entered", 0);
        MakerProtectionContract mpc = MakerProtectionContract(payable(buffer));
        address underwriterPool = mpc.underwriterPool();
        emit DebugLogAddr("Strategy: underwriterPool", underwriterPool);

        // 1. Approvals: allow the pool to pull assets from MPC
        if (totalDebtRecovered > 0) {
            emit DebugLog("Strategy: approving debtToken", totalDebtRecovered);
            mpc.approveUnderwriterPool(debtToken, totalDebtRecovered);
        }
        if (totalCollateralRecovered > 0 && collateralToken != address(0)) {
            emit DebugLog("Strategy: approving collateralToken", totalCollateralRecovered);
            mpc.approveUnderwriterPool(collateralToken, totalCollateralRecovered);
        }

        // 2. Fetch price for the pool's calculation
        uint256 price = mpc.getCurrentPrice(mpc.cdpManager().ilks(mpc.cdpId()));
        emit DebugLog("Strategy: price", price);

        // 3. Let the pool handle distribution and accounting
        emit DebugLog("Strategy: calling pool.distributeRecovery", 0);
        IUnderwriterPool(underwriterPool).distributeRecovery(
            buffer,
            bot,
            totalDebtRecovered,
            totalCollateralRecovered,
            collateralToken,
            price
        );
        emit DebugLog("Strategy: pool.distributeRecovery returned", 0);
    }
}
