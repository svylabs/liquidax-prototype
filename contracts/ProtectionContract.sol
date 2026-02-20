// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "./interfaces/ICdpManager.sol";
import "./interfaces/IJoin.sol";
import "./interfaces/IDaiJoin.sol";

contract ProtectionContract {
    struct GhostBuffer {
        uint256 totalDeposited;
        uint256 totalUsed;
        uint256 usageCount;
    }

    IVat public immutable vat;
    ISpotter public immutable spotter;
    ICdpManager public immutable cdpManager;
    IDaiJoin public immutable daiJoin;
    IERC20 public immutable dai;
    
    uint256 public immutable cdpId;
    address public immutable vaultOwner;
    uint256 public immutable triggerHF; // 1.1e18
    uint256 public immutable targetHF;  // 1.2e18

    mapping(address => GhostBuffer) public ghostBuffers;

    constructor(
        address _vaultOwner, 
        address _vat, 
        address _spotter,
        address _cdpManager,
        address _daiJoin,
        address _dai,
        uint256 _cdpId,
        uint256 _triggerHF,
        uint256 _targetHF
    ) {
        vaultOwner = _vaultOwner;
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpManager = ICdpManager(_cdpManager);
        daiJoin = IDaiJoin(_daiJoin);
        dai = IERC20(_dai);
        cdpId = _cdpId;
        triggerHF = _triggerHF;
        targetHF = _targetHF;
    }

    function deposit(address token, uint256 amount) external payable {
        if (token == address(0)) {
            // ETH premium deposit
            require(msg.value == amount, "Incorrect ETH amount");
        } else {
            // DAI buffer deposit
            require(msg.value == 0, "ETH sent for ERC20 deposit");
            IERC20(token).transferFrom(msg.sender, address(this), amount);
        }
        ghostBuffers[token].totalDeposited += amount;
    }

    function protect() external {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        
        if (art == 0) return;

        // RAD = 45 decimals
        uint256 totalCollateralValueRAD = ink * getCurrentPrice(ilk);
        uint256 totalDebtValueRAD = art * rate;
        
        // HF = (CollateralValue / DebtValue / (mat / RAY)) * 1e18
        uint256 currentHF = (totalCollateralValueRAD * 1e18) / (totalDebtValueRAD * mat / 1e27);

        if (currentHF < triggerHF) {
            // targetDebtValueRAD = (totalCollateralValueRAD * 1e18) / (targetHF * mat / 1e27)
            uint256 targetDebtValueRAD = (totalCollateralValueRAD * 1e18) / (targetHF * mat / 1e27);
            if (totalDebtValueRAD <= targetDebtValueRAD) return;

            uint256 daiToRepayRAD = totalDebtValueRAD - targetDebtValueRAD;
            uint256 daiToRepay = daiToRepayRAD / 1e27; // RAD to WAD

            // Cap at available DAI
            uint256 availableDai = ghostBuffers[address(dai)].totalDeposited - ghostBuffers[address(dai)].totalUsed;
            if (daiToRepay > availableDai) {
                daiToRepay = availableDai;
                daiToRepayRAD = daiToRepay * 1e27;
            }

            if (daiToRepay > 0) {
                uint256 dart = daiToRepayRAD / rate;

                // Approve and Join DAI
                dai.approve(address(daiJoin), daiToRepay);
                daiJoin.join(urn, daiToRepay);
                
                // Repay debt
                cdpManager.frob(cdpId, 0, -int256(dart));
                
                ghostBuffers[address(dai)].totalUsed += daiToRepay;
                ghostBuffers[address(dai)].usageCount += 1;
            }
        }
    }

    function getCurrentPrice(bytes32 ilk) public view returns (uint256) {
        (, , uint256 spot, , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        uint256 par = spotter.par();

        return (spot * mat) / par;
    }

    function getLiquidationPrice(bytes32 ilk) public view returns (uint256) {
        (, , uint256 spot, , ) = vat.ilks(ilk);
        return spot;
    }

    receive() external payable {}
}
