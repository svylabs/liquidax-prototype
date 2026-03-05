// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ICdpManager {
    function urns(uint256) external view returns (address);
    function ilks(uint256) external view returns (bytes32);
    function frob(uint256, int256, int256) external;
    function give(uint256, address) external;
    function flux(uint256, address, uint256) external;
    function move(uint256, address, uint256) external;
}
