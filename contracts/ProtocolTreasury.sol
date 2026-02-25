// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./ProtocolGovernance.sol";

interface IGhostBufferForTreasury {
    function payProtocolFee(uint256 amount) external;
    function protocolFeeAmount() external view returns (uint256);
}

/**
 * @title ProtocolTreasury
 * @dev Recipient of protocol fees, triggered by pools.
 */
contract ProtocolTreasury is Ownable {
    ProtocolGovernance public governance;
    
    mapping(address => uint256) public totalFeesCollected;
    mapping(address => bool) public isBufferPaid;

    event FeeCollected(address indexed buffer, uint256 amount, uint256 baseFee, uint256 durationFee);
    event DebugFee(address indexed buffer, uint256 totalFee, uint256 protocolFeeAmount);
    event DebugReceive(address indexed sender, uint256 amount);


    constructor(address _governance) Ownable(msg.sender) {
        governance = ProtocolGovernance(_governance);
    }

    function setGovernance(address _governance) external onlyOwner {
        governance = ProtocolGovernance(_governance);
    }

    /**
     * @dev Called by UnderwriterPools to ensure protocol fees are paid before liquidity is provided.
     */
    function collectFee(address ghostBuffer, uint256 duration) external {
        (uint256 bFee, uint256 dFee) = governance.getFeeBreakdown(duration);
        uint256 totalFee = bFee + dFee;
        
        if (totalFee > 0) {
            IGhostBufferForTreasury(ghostBuffer).payProtocolFee(totalFee);
            totalFeesCollected[ghostBuffer] += totalFee;
        }
        
        isBufferPaid[ghostBuffer] = true;
        emit FeeCollected(ghostBuffer, totalFee, bFee, dFee);
    }

    function withdraw(address payable to, uint256 amount) external onlyOwner {
        (bool success, ) = to.call{value: amount}("");
        require(success, "Withdraw failed");
    }

    receive() external payable {
        emit DebugReceive(msg.sender, msg.value);
    }
}
