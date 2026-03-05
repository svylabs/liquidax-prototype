// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../interfaces/IRecoveryStrategy.sol";
import "../MakerProtectionContract.sol";
import "../interfaces/IUnderwriterPool.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "hardhat/console.sol";

/**
 * @title CollateralWithdrawStrategy
 * @dev A recovery strategy that tries multiple options to recover underwriter capital.
 */
contract CollateralWithdrawStrategy is IRecoveryStrategy {
    function recover(
        address buffer, 
        uint256 collateralAvailable, 
        uint256 debtReclaimable, 
        uint256 collateralPrice,
        bytes calldata data
    ) external override returns (uint256 amountRecovered) {
        MakerProtectionContract mpc = MakerProtectionContract(payable(buffer));
        
        console.log("Strategy: Starting recovery for buffer", buffer);

        // Standard implementation for prototype:
        // Reclaim all available if shortfall
        uint256 toTake = collateralAvailable;
        if (toTake > 0) {
            mpc.reclaimCollateralTo(address(mpc), toTake);
        }

        return 0; // Simplified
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

        // 1. Approvals
        if (totalDebtRecovered > 0) {
            mpc.approveUnderwriterPool(debtToken, totalDebtRecovered);
        }
        if (totalCollateralRecovered > 0 && collateralToken != address(0)) {
            mpc.approveUnderwriterPool(collateralToken, totalCollateralRecovered);
        }

        // 2. Fetch price
        uint256 price = mpc.getCurrentPrice(mpc.cdpManager().ilks(mpc.cdpId()));

        // 3. Pool distribution (CollateralWithdrawStrategy might have 0 bot fee, 
        // but for consistency we use the same pool method)
        IUnderwriterPool(underwriterPool).distributeRecovery(
            buffer,
            bot,
            totalDebtRecovered,
            totalCollateralRecovered,
            collateralToken,
            price
        );
    }

    function tryDirectWithdraw(MakerProtectionContract mpc) external returns (uint256) {
        return 0; // Simplified
    }
}
