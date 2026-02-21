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
    IERC20 public immutable asset;
    
    uint256 public totalShares;
    mapping(address => uint256) public shares;
    
    uint256 public deployedFunds;
    mapping(address => uint256) public bufferBalances;

    // --- Pricing Parameters ---
    struct PricingParams {
        uint256 baseRate;       // Flat fee
        uint256 durationRate;   // Fee per second
        uint256 collateralRate; // Fee per unit of asset
    }
    PricingParams public pricingParams;

    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event Deployed(address indexed buffer, uint256 amount);
    event Reclaimed(address indexed buffer, uint256 amount);
    event PremiumCollected(address indexed buffer, uint256 amount);
    event PricingParamsUpdated(uint256 baseRate, uint256 durationRate, uint256 collateralRate);

    constructor(address _manager, address _asset) {
        require(_manager != address(0), "Invalid manager");
        require(_asset != address(0), "Invalid asset");
        manager = _manager;
        asset = IERC20(_asset);
    }

    /**
     * @dev Returns the total assets managed by the pool (liquid + deployed).
     */
    function totalAssets() public view returns (uint256) {
        return asset.balanceOf(address(this)) + deployedFunds;
    }

    /**
     * @dev Users deposit asset to get shares.
     */
    function deposit(uint256 amount) external nonReentrant {
        require(amount > 0, "Cannot deposit 0");
        
        uint256 currentAssets = totalAssets();
        
        asset.transferFrom(msg.sender, address(this), amount);
        
        uint256 sharesToMint;
        if (totalShares == 0) {
            sharesToMint = amount;
        } else {
            sharesToMint = (amount * totalShares) / currentAssets;
        }
        
        shares[msg.sender] += sharesToMint;
        totalShares += sharesToMint;
        
        emit Staked(msg.sender, amount, sharesToMint);
    }

    /**
     * @dev Users burn shares to withdraw asset. Fails if insufficient liquid assets.
     */
    function withdraw(uint256 _shares) external nonReentrant {
        require(_shares > 0 && shares[msg.sender] >= _shares, "Invalid shares");
        
        uint256 amountToReturn = (_shares * totalAssets()) / totalShares;
        require(asset.balanceOf(address(this)) >= amountToReturn, "Insufficient liquidity");
        
        shares[msg.sender] -= _shares;
        totalShares -= _shares;
        
        asset.transfer(msg.sender, amountToReturn);
        
        emit Unstaked(msg.sender, amountToReturn, _shares);
    }

    /**
     * @dev Manager sets pricing parameters for instant liquidity.
     */
    function setPricingParams(uint256 _baseRate, uint256 _durationRate, uint256 _collateralRate) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_baseRate, _durationRate, _collateralRate);
        emit PricingParamsUpdated(_baseRate, _durationRate, _collateralRate);
    }

    /**
     * @dev Calculates premium for a given buffer amount and duration.
     */
    function getPrice(uint256 _amount, uint256 _duration) public view returns (uint256) {
        return pricingParams.baseRate + 
               ((pricingParams.durationRate * _duration) / 1 days) + 
               ((pricingParams.collateralRate * _amount) / 10000); // 10000 = 100% (basis points)
    }

    /**
     * @dev Borrower buys instant protection for an existing GhostBuffer (e.g., MakerProtectionContract).
     * Pool funds it immediately.
     */
    function fundProtection(address _buffer, uint256 _amount) external nonReentrant {
        // Collect premium (borrower must approve pool)
        // For simplicity in this demo, we'll assume the premium calculation is handled or fixed.
        // Actually, let's keep the pricing logic if possible.
        // But GhostBuffer has a fillDuration and minimumBuffer which we can use.
        GhostBuffer buffer = GhostBuffer(payable(_buffer));
        require(buffer.borrower() == msg.sender, "Only borrower can buy protection");
        require(buffer.minimumBuffer() == _amount, "Amount mismatch");
        require(!buffer.isActivated(), "Buffer already active");

        uint256 price = getPrice(_amount, buffer.fillDuration());
        asset.transferFrom(msg.sender, address(this), price);
        
        require(asset.balanceOf(address(this)) >= _amount, "Insufficient pool liquidity");

        bufferBalances[_buffer] = _amount;
        deployedFunds += _amount;

        asset.approve(_buffer, _amount);
        buffer.deposit(_amount);

        emit Deployed(_buffer, _amount);
    }

    /**
     * @dev Manager deploys pool funds to a GhostBuffer manually.
     */
    function deploy(address _buffer, uint256 _amount) external nonReentrant {
        require(msg.sender == manager, "Only manager");
        require(asset.balanceOf(address(this)) >= _amount, "Insufficient pool balance");
        
        bufferBalances[_buffer] += _amount;
        deployedFunds += _amount;
        
        asset.approve(_buffer, _amount);
        GhostBuffer(payable(_buffer)).deposit(_amount);
        
        emit Deployed(_buffer, _amount);
    }

    /**
     * @dev Reclaims funds from a failed GhostBuffer ("Kill" event).
     */
    function reclaim(address _buffer) external nonReentrant {
        uint256 initialBalance = asset.balanceOf(address(this));
        GhostBuffer(payable(_buffer)).withdraw();
        uint256 regained = asset.balanceOf(address(this)) - initialBalance;
        
        require(regained > 0, "No funds reclaimed");
        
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
        uint256 initialBalance = asset.balanceOf(address(this));
        GhostBuffer(payable(_buffer)).claimPremium();
        uint256 collected = asset.balanceOf(address(this)) - initialBalance;
        
        require(collected > 0, "No premium collected");
        
        emit PremiumCollected(_buffer, collected);
    }
}
