// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IComet {
    function supplyTo(address dst, address asset, uint256 amount) external;
    function userBasic(address account) external view returns (int104 principal, uint64 lastAccrualTime);
    function userCollateral(address account, address asset) external view returns (uint128 balance, uint128 lastInternalBalance);
    function isLiquidatable(address account) external view returns (bool);
    function getAssetInfoBySymbol(string calldata symbol) external view returns (
        address asset,
        address priceFeed,
        uint64 scale,
        uint64 borrowCollateralFactor,
        uint64 liquidateCollateralFactor,
        uint64 reserveFactor,
        uint256 supplyCap
    );
    function getPrice(address priceFeed) external view returns (uint256);
    function baseTokenPriceFeed() external view returns (address);
    function numAssets() external view returns (uint8);
    function getAssetInfo(uint8 i) external view returns (
        address asset,
        address priceFeed,
        uint64 scale,
        uint64 borrowCollateralFactor,
        uint64 liquidateCollateralFactor,
        uint64 reserveFactor,
        uint256 supplyCap
    );
}
