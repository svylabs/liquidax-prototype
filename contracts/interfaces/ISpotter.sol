// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ISpotter {
    function ilks(bytes32) external view returns (
        address pip,
        uint256 mat
    );
    function par() external view returns (uint256);
}
