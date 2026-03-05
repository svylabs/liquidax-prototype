// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IEthJoin {
    function join(address) external payable;
    function exit(address, uint) external;
    function vat() external view returns (address);
    function ilk() external view returns (bytes32);
}

interface IGemJoin {
    function gem() external view returns (address);
    function join(address, uint) external;
    function exit(address, uint) external;
    function vat() external view returns (address);
    function ilk() external view returns (bytes32);
}
