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
            
            // Vat/dust check: if targetDebt < dust, we should target 0 or dust
            (, , , , uint256 dust) = vat.ilks(ilk);
            if (targetDebtValueRAD < dust) {
                targetDebtValueRAD = 0; // Try to wipe
            }

            if (totalDebtValueRAD <= targetDebtValueRAD) return;

            uint256 daiToRepayRAD = totalDebtValueRAD - targetDebtValueRAD;
            uint256 dart = daiToRepayRAD / rate;
            
            if (dart == 0) return;

            // Calculate exact DAI needed in WAD
            uint256 radNeeded = dart * rate;
            uint256 daiToPull = (radNeeded + 1e27 - 1) / 1e27;

            // Cap at available buffer
            uint256 available = totalBuffer - totalUsed;
            if (daiToPull > available) {
                daiToPull = available;
                radNeeded = daiToPull * 1e27;
                dart = radNeeded / rate;
            }

            // After capping, check dust again
            // If remaining debt (totalDebt - radNeeded) is > 0 and < dust, we must reduce radNeeded
            uint256 remainingDebtRAD = totalDebtValueRAD - (dart * rate);
            if (remainingDebtRAD > 0 && remainingDebtRAD < dust) {
                // We are in the dust zone. Must either repay more to hit 0, or repay less to stay at dust.
                // Since we already capped by available buffer, we probably can't repay more.
                // So we repay less to stay exactly at the dust limit.
                if (totalDebtValueRAD > dust) {
                    uint256 maxRepayRAD = totalDebtValueRAD - dust;
                    dart = maxRepayRAD / rate;
                    radNeeded = dart * rate;
                    daiToPull = (radNeeded + 1e27 - 1) / 1e27;
                } else {
                    // Already below dust? (Should not happen normally but possible in edge cases)
                    return;
                }
            }

            if (dart > 0 && daiToPull > 0) {
                _pullFunds(daiToPull);
                
                // Approve and Join DAI to the URN (matching DssProxyActions.wipe)
                asset.approve(address(daiJoin), daiToPull);
                daiJoin.join(urn, daiToPull);
                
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

    /**
     * @dev Allows the borrower to reclaim their vault if the protection failed to activate.
     */
    function reclaimVault() external {
        require(msg.sender == borrower, "Only borrower");
        require(!isActivated, "Already activated");
        require(block.timestamp > activationDeadline, "Funding period not yet over");

        cdpManager.give(cdpId, borrower);
    }
}
