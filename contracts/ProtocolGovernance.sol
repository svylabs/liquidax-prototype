// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ProtocolGovernance
 * @dev Manages central protocol configuration and pricing.
 */
contract ProtocolGovernance is Ownable {
    uint256 public baseFee;          // Flat fee in ETH (e.g., 0.01 * 1e18)
    uint256 public durationFeeRate;  // Fee per second in ETH (e.g., 0.0000001 * 1e18)

    event ProtocolFeesUpdated(uint256 baseFee, uint256 durationFeeRate);

    constructor(uint256 _baseFee, uint256 _durationFeeRate) Ownable(msg.sender) {
        baseFee = _baseFee;
        durationFeeRate = _durationFeeRate;
    }

    function setProtocolFees(uint256 _baseFee, uint256 _durationFeeRate) external onlyOwner {
        baseFee = _baseFee;
        durationFeeRate = _durationFeeRate;
        emit ProtocolFeesUpdated(_baseFee, _durationFeeRate);
    }

    function calculateFee(uint256 duration) public view returns (uint256) {
        return baseFee + (durationFeeRate * duration);
    }

    function getFeeBreakdown(uint256 duration) public view returns (uint256 _baseFee, uint256 _durationFee) {
        _baseFee = baseFee;
        _durationFee = durationFeeRate * duration;
    }
}
