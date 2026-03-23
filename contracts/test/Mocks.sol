// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract ERC20Mock is ERC20 {
    constructor(string memory name, string memory symbol) ERC20(name, symbol) {}

    function mint(address account, uint256 amount) public {
        _mint(account, amount);
    }

    function burn(address account, uint256 amount) public {
        _burn(account, amount);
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

contract VatMock {
    struct Ilk {
        uint256 Art;
        uint256 rate;
        uint256 spot;
        uint256 line;
        uint256 dust;
    }
    struct Urn {
        uint256 ink;
        uint256 art;
    }
    mapping(bytes32 => Ilk) public ilks;
    mapping(bytes32 => mapping(address => uint256)) public gem;
    mapping(bytes32 => mapping(address => Urn)) public urns;

    function setIlk(bytes32 ilk, uint256 Art, uint256 rate, uint256 spot, uint256 line, uint256 dust) external {
        ilks[ilk] = Ilk(Art, rate, spot, line, dust);
    }
    
    function setUrn(bytes32 ilk, address u, uint256 ink, uint256 art) external {
        urns[ilk][u] = Urn(ink, art);
    }

    function flux(bytes32 ilk, address src, address dst, uint256 wad) external {}
    function move(address src, address dst, uint256 rad) external {}
}

contract SpotterMock {
    struct Ilk {
        address pip;
        uint256 mat;
    }
    mapping(bytes32 => Ilk) public ilks;
    uint256 public par = 1e27;

    function setIlk(bytes32 ilk, address pip, uint256 mat) external {
        ilks[ilk] = Ilk(pip, mat);
    }
    function setPar(uint256 _par) external {
        par = _par;
    }
}

contract ProtocolTreasuryMock {
    function collectFee(address, uint256, uint256) external payable {}
    function governance() external view returns (address) { return address(0); }
}
