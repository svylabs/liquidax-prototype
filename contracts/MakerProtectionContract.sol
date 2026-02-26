// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./GhostBuffer.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "./interfaces/ICdpManager.sol";
import "./interfaces/IDaiJoin.sol";
import "./interfaces/IJoin.sol";
import "./interfaces/IWETH.sol";
import "hardhat/console.sol";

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
    uint256 public immutable targetHF;  // e.g. 1.25e18
    bool public immutable useEthJoin;
    uint256 public constant EFFICIENCY_CEILING = 1.35 * 1e18; // Reclaim if HF > 1.35

    event RescueExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount);
    event RebalanceExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount);
    event Injected(uint256 amount);
    event Reclaimed(uint256 amount);

    constructor(
        address _borrower,
        uint256 _fillDuration,
        uint256 _minimumBuffer,
        address _asset,
        FundingModel _fundingModel,
        Mechanism _mechanism,
        Strategy _strategy,
        address _vat,
        address _spotter,
        address _cdpManager,
        address _daiJoin,
        uint256 _cdpId,
        uint256 _triggerHF,
        uint256 _targetHF,
        bool _useEthJoin,
        address _protocolTreasury
    ) GhostBuffer(_borrower, _fillDuration, _minimumBuffer, _asset, _fundingModel, _mechanism, _strategy, _protocolTreasury) payable {
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpManager = ICdpManager(_cdpManager);
        daiJoin = IDaiJoin(_daiJoin);
        cdpId = _cdpId;
        triggerHF = _triggerHF;
        targetHF = _targetHF;
        useEthJoin = _useEthJoin;
    }

    function test() external pure {
        revert("TEST_HIT");
    }

    function protect() external {
        uint256 currentHF = getHealthFactor();
        
        if (strategy == Strategy.OneShot || currentHF < triggerHF) {
            _executeRescue(currentHF);
            triggerBounty(); 
        } else if (currentHF > EFFICIENCY_CEILING) {
            _reclaimToTarget(currentHF);
            triggerBounty(); 
        }
    }

    function getHealthFactor() public view returns (uint256) {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        if (art == 0) return 999 * 1e18;
        
        uint256 totalCollateralValueRAD = ink * getCurrentPrice(ilk);
        uint256 totalDebtValueRAD = art * rate;
        return (totalCollateralValueRAD * 1e18) / (totalDebtValueRAD * mat / 1e27);
    }

    function _executeRescue(uint256 currentHF) internal {
        if (strategy == Strategy.OneShot) {
            uint256 amount = totalBuffer - totalUsed;
            require(amount > 0, "AMT_0");
            if (mechanism == Mechanism.CollateralInjection) {
                _applyCollateral(amount);
            } else {
                // For RepayDebt, cap by the actual debt to avoid frob revert
                bytes32 ilk = cdpManager.ilks(cdpId);
                address urn = cdpManager.urns(cdpId);
                (, uint256 art) = vat.urns(ilk, urn);
                (, uint256 rate, , , ) = vat.ilks(ilk);
                
                uint256 dart = (amount * 1e27) / rate;
                if (dart > art) {
                    dart = art;
                    amount = (dart * rate + 1e27 - 1) / 1e27; 
                }
                
                if (amount > 0) {
                    _applyRepayment(amount);
                }
            }
            emit RescueExecuted(currentHF, getHealthFactor(), amount);
        } else {
            if (mechanism == Mechanism.CollateralInjection) {
                _injectCollateralToTarget(currentHF);
            } else {
                _repayDebtToTarget(currentHF);
            }
        }
    }

    function _repayDebtToTarget(uint256 currentHF) internal {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        
        uint256 totalCollateralValueRAD = ink * getCurrentPrice(ilk);
        uint256 targetDebtValueRAD = (totalCollateralValueRAD * 1e18) / (targetHF * mat / 1e27);
        
        (, , , , uint256 dust) = vat.ilks(ilk);
        if (targetDebtValueRAD < dust) targetDebtValueRAD = 0;

        uint256 totalDebtValueRAD = art * rate;
        if (totalDebtValueRAD <= targetDebtValueRAD) return;

        uint256 daiToRepayRAD = totalDebtValueRAD - targetDebtValueRAD;
        uint256 dart = daiToRepayRAD / rate;
        if (dart == 0) return;

        uint256 daiToPull = (dart * rate + 1e27 - 1) / 1e27;
        uint256 available = totalBuffer - totalUsed;
        if (daiToPull > available) {
            daiToPull = available;
            dart = (daiToPull * 1e27) / rate;
        }

        if (dart > 0) {
            _applyRepayment(daiToPull);
            emit RescueExecuted(currentHF, getHealthFactor(), daiToPull);
        }
    }

    function _injectCollateralToTarget(uint256 currentHF) internal {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        uint256 priceRay = getCurrentPrice(ilk);
        
        if (art == 0) return;

        uint256 totalDebtValueRAD = art * rate;
        uint256 targetCollateralValueRAD = (targetHF * (totalDebtValueRAD * mat / 1e27)) / 1e18;
        
        uint256 currentColValueRAD = ink * priceRay;
        
        if (currentColValueRAD >= targetCollateralValueRAD) return;
        
        uint256 deficitRAD = targetCollateralValueRAD - currentColValueRAD;
        uint256 gemToInject = deficitRAD / priceRay;
        
        uint256 available = totalBuffer - totalUsed;
        if (gemToInject > available) gemToInject = available;

        if (gemToInject > 0) {
            _applyCollateral(gemToInject);
            emit RescueExecuted(currentHF, getHealthFactor(), gemToInject);
        }
    }

    function _applyRepayment(uint256 amount) internal {
        console.log("Repayment: amount", amount);
        _pullFunds(amount);
        console.log("Repayment: funds pulled");
        address urn = cdpManager.urns(cdpId);
        bytes32 ilk = cdpManager.ilks(cdpId);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        uint256 dart = (amount * 1e27) / rate;
        console.log("Repayment: dart", dart);
        
        asset.approve(address(daiJoin), amount);
        console.log("Repayment: approved");
        daiJoin.join(urn, amount);
        console.log("Repayment: joined");
        cdpManager.frob(cdpId, 0, -int256(dart));
        console.log("Repayment: frobbed");
        emit Injected(amount);
    }

    function _applyCollateral(uint256 amount) internal {
        _pullFunds(amount);
        address urn = cdpManager.urns(cdpId);
        if (useEthJoin) {
            IWETH(address(asset)).withdraw(amount);
            // Using raw call for robustness across different join versions
            (bool success, bytes memory data) = address(daiJoin).call{value: amount}(abi.encodeWithSignature("join(address)", urn));
            if (!success) {
                if (data.length > 0) {
                    assembly { revert(add(data, 32), mload(data)) }
                }
                require(false, "Join failed");
            }
        } else {
            asset.approve(address(daiJoin), amount);
            IGemJoin(address(daiJoin)).join(urn, amount);
        }

        cdpManager.frob(cdpId, int256(amount), 0);
        emit Injected(amount);
    }

    function _reclaimToTarget(uint256 currentHF) internal {
        // Only reclaim if buffer needs refilling
        uint256 currentBuffer = asset.balanceOf(address(this));
        if (currentBuffer >= targetAmount) return;

        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);

        uint256 totalCollateralValueRAD = ink * getCurrentPrice(ilk);
        // We want to reduce collateral to reach targetHF (Optimization)
        // targetCollateralValue = (targetHF * Debt * mat)
        uint256 targetCollateralRAD = (targetHF * (art * rate) * mat) / (1e18 * 1e27);
        
        if (totalCollateralValueRAD <= targetCollateralRAD) return;

        uint256 excessValueRAD = totalCollateralValueRAD - targetCollateralRAD;
        uint256 ethToWithdraw = excessValueRAD / getCurrentPrice(ilk);
        
        uint256 deficit = targetAmount - currentBuffer;
        if (ethToWithdraw > deficit) ethToWithdraw = deficit;

        if (ethToWithdraw > 0) {
            // Note: Reclaiming collateral from Maker requires drawing it out.
            cdpManager.frob(cdpId, -int256(ethToWithdraw), 0);
            
            emit Reclaimed(ethToWithdraw);
            emit RebalanceExecuted(currentHF, getHealthFactor(), ethToWithdraw);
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
