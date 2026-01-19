// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

struct MarketParams {
    address loanToken;
    address collateralToken;
    address oracle;
    address irm;
    uint256 lltv;
}

struct Position {
    uint256 supplyShares;
    uint256 borrowShares;
    uint256 collateral;
}

struct Market {
    uint128 totalSupplyAssets;
    uint128 totalSupplyShares;
    uint128 totalBorrowAssets;
    uint128 totalBorrowShares;
    uint128 lastUpdate;
    uint128 fee;
}

interface IMorpho {
    function supplyCollateral(
        MarketParams memory marketParams,
        uint256 assets,
        address onBehalf,
        bytes memory data
    ) external;

    function position(bytes32 id, address user) external view returns (Position memory);

    function market(bytes32 id) external view returns (Market memory);
}

interface IMorphoOracle {
    /// @notice Returns the price of 1 collateral token unit in loan token units, scaled by 1e36.
    function price() external view returns (uint256);
}
