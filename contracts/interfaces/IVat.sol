// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IVat {
    function ilks(bytes32) external view returns (
        uint256 Art,
        uint256 rate,
        uint256 spot,
        uint256 line,
        uint256 dust
    );

    function urns(bytes32, address) external view returns (
        uint256 ink,
        uint256 art
    );
    function wards(address) external view returns (uint256);
    function gem(bytes32, address) external view returns (uint256);
    function hope(address) external;
}
