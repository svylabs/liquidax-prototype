// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./GhostBuffer.sol";

/**
 * @title InstantUnderwriterPool
 * @dev Underwriter Pool with instant liquidity and a pricing function. Underwriters set pricing parameters. Borrowers specify collateral/duration, contract prices and deploys to GhostBuffer, and manages premium distribution to stakers.
 */
contract InstantUnderwriterPool is ReentrancyGuard {
    // --- Pool State ---
    address public immutable manager;
    uint256 public totalShares;
    mapping(address => uint256) public shares;
    uint256 public deployedFunds;
    mapping(address => uint256) public bufferBalances;

    // --- Pricing Parameters (set by underwriter) ---
    struct PricingParams {
        uint256 baseRate; // e.g. 1e18 = 1.0 ETH per unit
        uint256 durationRate; // e.g. 1e16 = 0.01 ETH per second
        uint256 collateralRate; // e.g. 1e16 = 0.01 ETH per collateral unit
    }
    PricingParams public pricingParams;

    // --- Events ---
    event Staked(address indexed user, uint256 amount, uint256 sharesMinted);
    event Unstaked(address indexed user, uint256 amount, uint256 sharesBurned);
    event InstantLiquidity(address indexed borrower, address indexed buffer, uint256 collateral, uint256 duration, uint256 price);
    event PricingParamsUpdated(uint256 baseRate, uint256 durationRate, uint256 collateralRate);
    event PremiumDistributed(uint256 amount);

    constructor(address _manager) {
        require(_manager != address(0), "Invalid manager");
        manager = _manager;
    }

    // --- Staking/Unstaking ---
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

    function totalAssets() public view returns (uint256) {
        return address(this).balance + deployedFunds;
    }

    // --- Pricing Parameter Management ---
    function setPricingParams(uint256 _baseRate, uint256 _durationRate, uint256 _collateralRate) external {
        require(msg.sender == manager, "Only manager");
        pricingParams = PricingParams(_baseRate, _durationRate, _collateralRate);
        emit PricingParamsUpdated(_baseRate, _durationRate, _collateralRate);
    }

    // --- Instant Liquidity Offer ---
    function requestLiquidity(uint256 collateral, uint256 duration, address buffer) external nonReentrant payable {
        require(collateral > 0 && duration > 0, "Invalid params");
        require(buffer != address(0), "Invalid buffer");
        uint256 price = getPrice(collateral, duration);
        require(msg.value >= price, "Insufficient payment");
        require(address(this).balance >= collateral, "Insufficient pool liquidity");
        // Deploy collateral to GhostBuffer
        bufferBalances[buffer] += collateral;
        deployedFunds += collateral;
        GhostBuffer(payable(buffer)).deposit{value: collateral}();
        // Distribute premium to stakers
        distributePremium(price);
        emit InstantLiquidity(msg.sender, buffer, collateral, duration, price);
        // Refund excess payment
        if (msg.value > price) {
            (bool success, ) = payable(msg.sender).call{value: msg.value - price}("");
            require(success, "Refund failed");
        }
    }

    // --- Pricing Function ---
    function getPrice(uint256 collateral, uint256 duration) public view returns (uint256) {
        PricingParams memory p = pricingParams;
        return p.baseRate + (p.durationRate * duration) + (p.collateralRate * collateral);
    }

    // --- Premium Distribution ---
    function distributePremium(uint256 amount) internal {
        // For simplicity, add to pool balance (pro-rata for stakers on withdrawal)
        // More complex logic can be added for instant distribution
        emit PremiumDistributed(amount);
    }

    receive() external payable {}
}
