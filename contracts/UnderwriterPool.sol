// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./GhostBuffer.sol";

/**
 * @title UnderwriterPool
 * @dev Pooled capital for underwriting GhostBuffers, managed by a professional underwriter.
 * Uses a share-based system for pro-rata distribution of premiums.
 */
contract UnderwriterPool is ReentrancyGuard {
    address public immutable manager;
    
    uint256 public totalShares;
    mapping(address => uint256) public shares;
    
    uint256 public deployedFunds;
    mapping(address => uint256) public bufferBalances;

    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event Deployed(address indexed buffer, uint256 amount);
    event Reclaimed(address indexed buffer, uint256 amount);
    event PremiumCollected(address indexed buffer, uint256 amount);

    constructor(address _manager) {
        require(_manager != address(0), "Invalid manager");
        manager = _manager;
    }

    /**
     * @dev Returns the total assets managed by the pool (liquid + deployed).
     */
    function totalAssets() public view returns (uint256) {
        return address(this).balance + deployedFunds;
    }

    /**
     * @dev Users deposit ETH to get shares.
     */
    function deposit() external payable nonReentrant {
        require(msg.value > 0, "Cannot deposit 0");
        
        uint256 currentAssets = totalAssets() - msg.value;
        uint256 sharesToMint;
        
        if (totalShares == 0) {
            sharesToMint = msg.value;
        } else {
            sharesToMint = (msg.value * totalShares) / currentAssets;
        }
        
        shares[msg.sender] += sharesToMint;
        totalShares += sharesToMint;
        
        emit Staked(msg.sender, msg.value, sharesToMint);
    }

    /**
     * @dev Users burn shares to withdraw ETH. Fails if insufficient liquid ETH.
     */
    function withdraw(uint256 _shares) external nonReentrant {
        require(_shares > 0 && shares[msg.sender] >= _shares, "Invalid shares");
        
        uint256 amountToReturn = (_shares * totalAssets()) / totalShares;
        require(address(this).balance >= amountToReturn, "Insufficient liquidity");
        
        shares[msg.sender] -= _shares;
        totalShares -= _shares;
        
        (bool success, ) = payable(msg.sender).call{value: amountToReturn}("");
        require(success, "Transfer failed");
        
        emit Unstaked(msg.sender, amountToReturn, _shares);
    }

    /**
     * @dev Manager deploys pool funds to a GhostBuffer.
     */
    function deploy(address _buffer, uint256 _amount) external nonReentrant {
        require(msg.sender == manager, "Only manager");
        require(address(this).balance >= _amount, "Insufficient pool balance");
        
        bufferBalances[_buffer] += _amount;
        deployedFunds += _amount;
        
        GhostBuffer(_buffer).deposit{value: _amount}();
        
        emit Deployed(_buffer, _amount);
    }

    /**
     * @dev Reclaims funds from a failed GhostBuffer ("Kill" event).
     */
    function reclaim(address _buffer) external nonReentrant {
        uint256 initialBalance = address(this).balance;
        GhostBuffer(_buffer).withdraw();
        uint256 regained = address(this).balance - initialBalance;
        
        require(regained > 0, "No funds reclaimed");
        
        // We might have joined multiple buffers, but we track per-buffer
        // Note: In a production case, we'd need more robust tracking of partial fills or lost funds
        if (regained > bufferBalances[_buffer]) {
            deployedFunds -= bufferBalances[_buffer];
            bufferBalances[_buffer] = 0;
        } else {
            deployedFunds -= regained;
            bufferBalances[_buffer] -= regained;
        }
        
        emit Reclaimed(_buffer, regained);
    }

    /**
     * @dev Collects premium from an activated GhostBuffer.
     */
    function claimPremium(address _buffer) external nonReentrant {
        uint256 initialBalance = address(this).balance;
        GhostBuffer(_buffer).claimPremium();
        uint256 collected = address(this).balance - initialBalance;
        
        require(collected > 0, "No premium collected");
        
        emit PremiumCollected(_buffer, collected);
    }

    receive() external payable {}
}
