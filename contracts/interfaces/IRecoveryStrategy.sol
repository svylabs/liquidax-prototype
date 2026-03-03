// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IRecoveryStrategy
 * @dev Interface for pluggable recovery logic used during emergency exits.
 */
interface IRecoveryStrategy {
    /**
     * @notice Recovers funds from a stressed GhostBuffer/Vault.
     * @param buffer The address of the GhostBuffer.
     * @param collateralAvailable Amount of collateral that can be safely withdrawn.
     * @param debtReclaimable Amount of debt (stablecoins) that can be drawn back (if applicable).
     * @param collateralPrice The current price of the collateral in RAY (1e27).
     * @param data Optional extra data for the recovery.
     * @return amountRecovered The equivalent value of asset recovered.
     */
    function recover(
        address buffer, 
        uint256 collateralAvailable, 
        uint256 debtReclaimable, 
        uint256 collateralPrice,
        bytes calldata data
    ) external returns (uint256 amountRecovered);
}
