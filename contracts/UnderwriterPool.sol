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

    // --- Pricing Parameters ---
    struct PricingParams {
        uint256 baseRate;           // Flat fee
        uint256 durationRate;       // Fee per second
        uint256 collateralRate;     // Fee per ETH (basis points)
        uint256 optimalUtilization; // Kink point (e.g. 8000 for 80%)
        uint256 surgeRate;          // Multiplier after kink (basis points)
    }
    PricingParams public pricingParams;

    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event Deployed(address indexed buffer, uint256 amount);
    event Reclaimed(address indexed buffer, uint256 amount);
    event PremiumCollected(address indexed buffer, uint256 amount);
    event PricingParamsUpdated(uint256 baseRate, uint256 durationRate, uint256 collateralRate);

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
     * @dev Manager sets pricing parameters for instant liquidity.
     */
    function setPricingParams(
        uint256 _baseRate, 
        uint256 _durationRate, 
        uint256 _collateralRate,
        uint256 _optimalUtilization,
        uint256 _surgeRate
    ) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_baseRate, _durationRate, _collateralRate, _optimalUtilization, _surgeRate);
        emit PricingParamsUpdated(_baseRate, _durationRate, _collateralRate);
    }

    /**
     * @dev Calculates the precise ETH needed to survival N drops between HF 1.10 and 1.15.
     * Logic: Injection = (0.05 * Debt) / (Price * LTV_Threshold).
     */
    function calculateSurvivalBuffer(
        uint256 _debt, 
        uint256 _price, 
        uint256 _ltvThreshold, 
        uint256 _drops
    ) public pure returns (uint256 totalNeeded) {
        uint256 currentPrice = _price;
        // Each drop is a price decline of (1.10 / 1.15)
        for (uint256 i = 0; i < _drops; i++) {
            // Price at the moment of the i-th rescue
            // For the 1st drop, we use the trigger price (Price * 1.10/1.15)
            currentPrice = (currentPrice * 110) / 115;
            
            // Amount to move from 1.10 to 1.15 HF
            // Math: (0.05 * Debt) / (currentPrice * ltvThreshold / 10000)
            uint256 injection = (_debt * 500 * 1e18) / (currentPrice * _ltvThreshold);
            totalNeeded += injection;
        }
    }

    /**
     * @dev Calculates premium for a given collateral amount and duration.
     * Incorporates Utilization Surge and Health Factor Risk.
     */
    function getPrice(
        uint256 _amount, 
        uint256 _duration, 
        uint256 _currentHF
    ) public view returns (uint256) {
        PricingParams memory p = pricingParams;
        
        // 1. Base + Duration
        uint256 cost = p.baseRate + ((p.durationRate * _duration) / 1 days);
        
        // 2. Risk Multiplier (HF-based)
        // If HF is high (e.g. 2.0), multiplier is low. If HF is 1.1, multiplier is high.
        // Multiplier = 1 / (HF - 1.0) scaled. 
        // For HF=1.1, 1/(0.1) = 10x. For HF=2.0, 1/(1.0) = 1x.
        uint256 riskMultiplier = 1e18;
        if (_currentHF > 1e18) {
            riskMultiplier = (1e18 * 1e18) / (_currentHF - 1e18);
        }

        // 3. Utilization Surge
        uint256 utilization = (deployedFunds * 10000) / totalAssets();
        uint256 surgeMultiplier = 10000;
        if (utilization > p.optimalUtilization) {
            surgeMultiplier += ((utilization - p.optimalUtilization) * p.surgeRate) / 10000;
        }

        // 4. Final Collateral Premium
        uint256 collateralPremium = (p.collateralRate * _amount * riskMultiplier * surgeMultiplier) / (10000 * 1e18 * 10000);
        
        return cost + collateralPremium;
    }

    /**
     * @dev Borrower buys instant protection.
     * Pool deploys a new GhostBuffer and funds it immediately.
     */
    function buyProtection(
        uint256 _amount, 
        uint256 _duration, 
        uint256 _currentHF
    ) external payable nonReentrant returns (address) {
        uint256 price = getPrice(_amount, _duration, _currentHF);
        require(msg.value >= price, "Insufficient premium");
        
        // Check pool liquidity (excluding the premium just paid)
        require(address(this).balance - msg.value >= _amount, "Insufficient pool liquidity");

        // Deploy new GhostBuffer
        GhostBuffer buffer = new GhostBuffer(msg.sender, _duration, _amount);
        address bufferAddr = address(buffer);

        bufferBalances[bufferAddr] = _amount;
        deployedFunds += _amount;

        // Fund the buffer
        buffer.deposit{value: _amount}();

        // Refund any excess premium
        uint256 refund = msg.value - price;
        if (refund > 0) {
            (bool success, ) = payable(msg.sender).call{value: refund}("");
            require(success, "Refund failed");
        }

        emit Deployed(bufferAddr, _amount);
        return bufferAddr;
    }

    /**
     * @dev Manager deploys pool funds to a GhostBuffer manually.
     */
    function deploy(address _buffer, uint256 _amount) external nonReentrant {
        require(msg.sender == manager, "Only manager");
        require(address(this).balance >= _amount, "Insufficient pool balance");
        
        bufferBalances[_buffer] += _amount;
        deployedFunds += _amount;
        
        GhostBuffer(payable(_buffer)).deposit{value: _amount}();
        
        emit Deployed(_buffer, _amount);
    }

    /**
     * @dev Reclaims funds from a failed GhostBuffer ("Kill" event).
     */
    function reclaim(address _buffer) external nonReentrant {
        uint256 initialBalance = address(this).balance;
        GhostBuffer(payable(_buffer)).withdraw();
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
        GhostBuffer(payable(_buffer)).claimPremium();
        uint256 collected = address(this).balance - initialBalance;
        
        require(collected > 0, "No premium collected");
        
        emit PremiumCollected(_buffer, collected);
    }

    receive() external payable {}
}
