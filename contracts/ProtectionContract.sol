
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract ProtectionContract is Ownable {
    constructor(address initialOwner) Ownable(initialOwner) {}

    // Add logic here if needed, for instance, a function that only owner can call
    function protectedFunction() external view onlyOwner returns (bool) {
        return true;
    }
}
