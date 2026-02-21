// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./GhostBuffer.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "./interfaces/ICdpManager.sol";
import "./interfaces/IDaiJoin.sol";

/**
 * @title MakerProtectionContract
 * @dev MakerDAO specific protection logic. Inherits from GhostBuffer to manage its own funds.
 */
contract MakerProtectionContract is GhostBuffer {
    IVat public immutable vat;
    ISpotter public immutable spotter;
    ICdpManager public immutable cdpManager;
    IDaiJoin public immutable daiJoin;
    
    uint256 public immutable cdpId;
    uint256 public immutable triggerHF; // e.g. 1.1e18
    uint256 public immutable targetHF;  // e.g. 1.2e18

    constructor(
        address _borrower,
        uint256 _fillDuration,
        uint256 _minimumBuffer,
        address _dai,
        FundingModel _fundingModel,
        address _vat,
        address _spotter,
        address _cdpManager,
        address _daiJoin,
        uint256 _cdpId,
        uint256 _triggerHF,
        uint256 _targetHF
    ) GhostBuffer(_borrower, _fillDuration, _minimumBuffer, _dai, _fundingModel) payable {
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpManager = ICdpManager(_cdpManager);
        daiJoin = IDaiJoin(_daiJoin);
        cdpId = _cdpId;
        triggerHF = _triggerHF;
        targetHF = _targetHF;
    }

    function protect() external nonReentrant {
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
            uint256 targetDebtValueRAD = (totalCollateralValueRAD * 1e18) / (targetHF * mat / 1e27);
            if (totalDebtValueRAD <= targetDebtValueRAD) return;

            uint256 daiToRepayRAD = totalDebtValueRAD - targetDebtValueRAD;
            uint256 daiToRepay = daiToRepayRAD / 1e27; // RAD to WAD

            // Cap at available buffer
            uint256 available = totalBuffer - totalUsed;
            if (daiToRepay > available) {
                daiToRepay = available;
                daiToRepayRAD = daiToRepay * 1e27;
            }

            if (daiToRepay > 0) {
                _pullFunds(daiToRepay);
                
                uint256 dart = daiToRepayRAD / rate;

                // Approve and Join DAI
                asset.approve(address(daiJoin), daiToRepay);
                daiJoin.join(urn, daiToRepay);
                
                // Repay debt
                cdpManager.frob(cdpId, 0, -int256(dart));
            }
        }
    }

    function getCurrentPrice(bytes32 ilk) public view returns (uint256) {
        (, , uint256 spot, , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        uint256 par = spotter.par();
        return (spot * mat) / par;
    }
}
