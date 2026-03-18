// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract ERC20Mock is ERC20 {
    constructor(string memory name, string memory symbol, address initialAccount, uint256 initialBalance) ERC20(name, symbol) {
        _mint(initialAccount, initialBalance);
    }

    function mint(address account, uint256 amount) public {
        _mint(account, amount);
    }
}

contract MockMakerProtectionContract {
    uint256 public totalUsed;
    uint8 public mechanism; // 0 = CollateralInjection, 1 = RepayDebt
    address public underwriterPool;
    address public asset;
    
    uint256 public lastReclaimedCollateral;
    address public lastReclaimTo;
    uint256 public lastReclaimedDebt;
    
    address public lastApprovedToken;
    uint256 public lastApprovedAmount;

    function setTotalUsed(uint256 _totalUsed) external { totalUsed = _totalUsed; }
    function setMechanism(uint8 _mechanism) external { mechanism = _mechanism; }
    function setUnderwriterPool(address _pool) external { underwriterPool = _pool; }
    function setAsset(address _asset) external { asset = _asset; }

    function reclaimCollateralTo(address to, uint256 amount) external {
        lastReclaimedCollateral = amount;
        lastReclaimTo = to;
    }

    function reclaimDebtTo(address to, uint256 amount) external {
        lastReclaimedDebt = amount;
        lastReclaimTo = to;
    }

    function approveUnderwriterPool(address token, uint256 amount) external {
        lastApprovedToken = token;
        lastApprovedAmount = amount;
    }

    function cdpManager() external view returns (address) { return address(this); }
    function cdpId() external view returns (uint256) { return 1; }
    function ilks(uint256) external view returns (bytes32) { return bytes32("ETH-A"); }
    function getCurrentPrice(bytes32) external view returns (uint256) { return 1500 * 1e27; }
}

contract MockUnderwriterPool {
    struct Recovery {
        address buffer;
        address bot;
        uint256 amount;
        uint256 collateralAmount;
        address collateralAsset;
        uint256 collateralPrice;
    }
    
    Recovery public lastRecovery;

    function distributeRecovery(
        address buffer,
        address bot, 
        uint256 amount, 
        uint256 collateralAmount, 
        address collateralAsset,
        uint256 collateralPrice
    ) external {
        lastRecovery = Recovery(buffer, bot, amount, collateralAmount, collateralAsset, collateralPrice);
    }
}
