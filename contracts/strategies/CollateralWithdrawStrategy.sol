// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../interfaces/IRecoveryStrategy.sol";
import "../MakerProtectionContract.sol";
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

        // 1. Waterfall Step 1: Try to withdraw collateral directly if possible (even if Stressful)
        // This might push HF lower, but it's an emergency exit.
        try this.tryDirectWithdraw(mpc) returns (uint256 amount) {
            if (amount > 0) {
                console.log("Strategy: Step 1 SUCCESS - Recovered", amount);
                return amount;
            }
        } catch {
            console.log("Strategy: Step 1 FAILED");
        }

        // 2. Waterfall Step 2: Try to liquidated a small portion of collateral via DEX (Simulated)
        // In a real implementation, this would call Uniswap to swap WETH -> DAI
        console.log("Strategy: Step 2 - DEX Liquidation (Simulated)");
        // amountRecovered = _simulateDexSwap(mpc);
        
        // For the prototype, we just return Step 1's failure or a placeholder
        return 0;
    }

    function tryDirectWithdraw(MakerProtectionContract mpc) external returns (uint256) {
        // This function would be called via delegatecall from MakerProtectionContract
        // so it has access to its storage and functions if correctly typed.
        // However, delegatecall into 'this' is tricky. 
        // In a real system, the logic would be inlined or handled via library.
        
        // For prototype, we simulate the 'frob' call
        // uint256 toReclaim = mpc.totalUsed();
        // mpc.cdpManager().frob(mpc.cdpId(), -int256(toReclaim), 0);
        return 0; // Simplified
    }
}
