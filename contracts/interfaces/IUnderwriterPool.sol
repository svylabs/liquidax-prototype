// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title IUnderwriterPool
 * @dev Interface for UnderwriterPools to handle recovery accounting.
 */
interface IUnderwriterPool {
    event RecoveryDistributed(
        address indexed buffer,
        address indexed bot,
        uint256 debtRecovered,
        uint256 collateralRecovered,
        uint256 botReward,
        uint256 netProfit
    );

    /**
     * @notice Distributes recovered funds from a protection contract.
     * @param bot The address of the bot to reward.
     * @param amount The amount of the primary asset recovered.
     * @param collateralAmount The amount of collateral recovered.
     * @param collateralAsset The address of the collateral asset (0x0 for ETH).
     */
    function distributeRecovery(
        address buffer,
        address bot, 
        uint256 amount, 
        uint256 collateralAmount, 
        address collateralAsset,
        uint256 collateralPrice
    ) external;

    function depositStake(uint256 amount) external;
    function withdrawFees() external;
    function withdrawStake(uint256 amount) external;
    function getAccruedFees(address user) external view returns (uint256);
    function recourseStrategy() external view returns (address);
}
