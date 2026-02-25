// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./ProtocolGovernance.sol";
import "hardhat/console.sol";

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
    
    mapping(address => uint256) public bufferBountyBalance; // Safety stages (drops) funded
    mapping(address => uint256) public totalFeesCollected;

    event FeeCollected(address indexed buffer, uint256 amount, uint256 drops);
    event BountyPaid(address indexed buffer, address indexed bot, uint256 amount);
    event DebugReceive(address indexed sender, uint256 amount);

    constructor(address _governance) Ownable(msg.sender) {
        governance = ProtocolGovernance(_governance);
    }

    function setGovernance(address _governance) external onlyOwner {
        governance = ProtocolGovernance(_governance);
    }

    /**
     * @dev Called by UnderwriterPools to push protocol fees and fund the bot gastank.
     */
    function collectFee(address ghostBuffer, uint256 duration, uint256 drops) external payable {
        console.log("Treasury: collectFee for", ghostBuffer);
        console.log("Treasury: duration", duration);
        console.log("Treasury: msg.value", msg.value);

        (uint256 bFee, uint256 dFee) = governance.getFeeBreakdown(duration);
        uint256 totalFee = bFee + dFee;
        console.log("Treasury: required totalFee", totalFee);
        
        require(msg.value >= totalFee, "Insufficient fee sent");
        
        totalFeesCollected[ghostBuffer] += msg.value;
        bufferBountyBalance[ghostBuffer] += drops;
        
        emit FeeCollected(ghostBuffer, msg.value, drops);
    }

    /**
     * @dev Called by GhostBuffer during protect() to refund the bot.
     */
    function payoutBounty(address bot) external {
        uint256 balance = bufferBountyBalance[msg.sender];
        require(balance > 0, "No bounty stages remaining");
        
        bufferBountyBalance[msg.sender] = balance - 1;
        
        // Fixed bounty for prototype: 0.005 ETH (adjust as needed or fetch from gov)
        uint256 amount = 0.005 ether;
        require(address(this).balance >= amount, "Treasury empty");
        
        (bool success, ) = bot.call{value: amount}("");
        require(success, "Bounty transfer failed");
        
        emit BountyPaid(msg.sender, bot, amount);
    }

    function withdraw(address payable to, uint256 amount) external onlyOwner {
        (bool success, ) = to.call{value: amount}("");
        require(success, "Withdraw failed");
    }

    receive() external payable {
        emit DebugReceive(msg.sender, msg.value);
    }
}
