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

    /**
     * @notice Distributes recovered assets between participants (e.g. bots, underwriters).
     * @param buffer The address of the GhostBuffer.
     * @param bot The address of the bot that triggered the recovery.
     * @param totalDebtRecovered Amount of debt token recovered.
     * @param debtToken Address of the debt token (asset).
     * @param totalCollateralRecovered Amount of collateral token recovered.
     * @param collateralToken Address of the collateral token (0x0 for ETH).
     */
    function distributeRecoveredAmounts(
        address buffer,
        address bot,
        uint256 totalDebtRecovered,
        address debtToken,
        uint256 totalCollateralRecovered,
        address collateralToken
    ) external;
}
