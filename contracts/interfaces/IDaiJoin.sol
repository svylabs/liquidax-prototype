// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IDaiJoin {
    function vat() external view returns (address);
    function dai() external view returns (address);
    function join(address urn, uint256 wad) external;
    function exit(address, uint) external;
}
