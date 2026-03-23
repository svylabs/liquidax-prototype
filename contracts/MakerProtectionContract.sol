// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./GhostBuffer.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "./interfaces/ICdpManager.sol";
import "./interfaces/IDaiJoin.sol";
import "./interfaces/IJoin.sol";
import "./interfaces/IWETH.sol";
import "./interfaces/IRecoveryStrategy.sol";
import "./interfaces/IUnderwriterPool.sol";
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
    IGemJoin public immutable gemJoin;
    
    uint256 public immutable cdpId;
    uint256 public immutable triggerHF; // e.g. 1.1e18
    uint256 public immutable targetHF;  // e.g. 1.25e18
    bool public immutable useEthJoin;
    uint256 public constant EFFICIENCY_CEILING = (135 * 1e18) / 100; // Reclaim if HF > 1.35

    event RescueExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount);
    event RebalanceExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount);
    event Injected(uint256 amount);
    event Reclaimed(uint256 amount);
    event RecoveryExecuted(uint256 collateralRecovered, uint256 debtRecovered);

    event EmergencyRecoveryDetails(
        uint256 collateralAvailable,
        uint256 debtReclaimable,
        uint256 totalDeficit,
        uint256 priceRay
    );

    constructor(
        address _borrower,
        address _underwriterPool,
        uint256 _fillDuration,
        uint256 _protectionDuration,
        uint256 _minimumBuffer,
        address _asset,
        FundingModel _fundingModel,
        Mechanism _mechanism,
        Strategy _strategy,
        address _vat,
        address _spotter,
        address _cdpManager,
        address _daiJoin,
        address _gemJoin,
        uint256 _cdpId,
        uint256 _triggerHF,
        uint256 _targetHF,
        bool _useEthJoin,
        address _protocolTreasury
    ) GhostBuffer(_borrower, _underwriterPool, _fillDuration, _protectionDuration, _minimumBuffer, _asset, _fundingModel, _mechanism, _strategy, _protocolTreasury) payable {
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpManager = ICdpManager(_cdpManager);
        daiJoin = IDaiJoin(_daiJoin);
        gemJoin = IGemJoin(_gemJoin);
        cdpId = _cdpId;
        triggerHF = _triggerHF;
        targetHF = _targetHF;
        useEthJoin = _useEthJoin;
    }


    function protect() external {
        emit DebugLog("MPC: protect() called", 0);
        uint256 currentHF = getHealthFactor();
        emit DebugLog("MPC: currentHF", currentHF);
        
        if (currentHF < triggerHF) {
            emit DebugLog("MPC: HF < triggerHF, rescue", 0);
            _executeRescue(currentHF);
            triggerBounty(); 
        } else if (currentHF > EFFICIENCY_CEILING) {
            emit DebugLog("MPC: HF > ceiling, reclaim", 0);
            _reclaimToTarget(currentHF);
            triggerBounty(); 
        }
    }

    /**
     * @dev Checks if the vault is healthy enough to exist without the protection capital.
     */
    function isHealthyWithoutBuffer() public view returns (bool) {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        if (art == 0) return true;

        uint256 netInk = ink;
        uint256 netArt = art;

        // Simulate removing the buffer
        uint256 currentlySupplied = totalUsed; // Amount already in the vault
        if (mechanism == Mechanism.CollateralInjection) {
            if (netInk < currentlySupplied) netInk = 0;
            else netInk -= currentlySupplied;
        } else {
            // RepayDebt - removing the buffer means increasing debt
            // But we need to handle the rate conversion correctly
            uint256 dart = (currentlySupplied * 1e27) / rate;
            netArt += dart;
        }

        uint256 totalCollateralValueRAD = netInk * getCurrentPrice(ilk);
        uint256 totalDebtValueRAD = netArt * rate;
        uint256 simulatedHF = (totalCollateralValueRAD * 1e18) / (totalDebtValueRAD * mat / 1e27);
        
        return simulatedHF >= targetHF;
    }

    /**
     * @dev Allows standard exit if the vault is healthy without the buffer at expiry.
     */
    function exit() external nonReentrant {
        require(isExpired(), "Not expired");
        require(isHealthyWithoutBuffer(), "Vault not healthy enough for standard exit");

        uint256 toReclaim = totalUsed;
        if (toReclaim > 0) {
            if (mechanism == Mechanism.RepayDebt) {
                _reclaimDebt(toReclaim);
            } else {
                _reclaimCollateral(toReclaim);
            }
        }

        uint256 remainingERC20 = asset.balanceOf(address(this));
        if (remainingERC20 > 0) {
            asset.transfer(underwriterPool, remainingERC20);
        }
    }

    function _handleEmergencyExit(address recoveryStrategy, bytes calldata data) internal override {
        emit DebugLog("MPC: entered _handleEmergencyExit", 0);
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        (,, uint256 spot,,) = vat.ilks(ilk);
        
        // Safety check: (ink - d_ink) * spot >= art * rate * 1.05
        uint256 minInk = (art * rate * 105) / (spot * 100);
        uint256 collateralAvailable = ink > minInk ? ink - minInk : 0;
        uint256 debtReclaimable = mechanism == Mechanism.RepayDebt ? totalUsed : 0;
        uint256 priceRay = getCurrentPrice(ilk);

        emit DebugLog("MPC: collateralAvailable", collateralAvailable);
        emit DebugLog("MPC: debtReclaimable", debtReclaimable);
        emit EmergencyRecoveryDetails(collateralAvailable, debtReclaimable, totalUsed, priceRay);

        IRecoveryStrategy strategyContract = IRecoveryStrategy(recoveryStrategy);
        address collateralToken = useEthJoin ? address(0) : (address(gemJoin) != address(0) ? address(gemJoin.gem()) : address(0));

        uint256 colBefore = collateralToken == address(0) ? address(this).balance : IERC20(collateralToken).balanceOf(address(this));
        uint256 debtBefore = asset.balanceOf(address(this));

        // 1. Recover assets (Debt/Collateral) back to this contract first
        emit DebugLog("MPC: calling strategy recover()", 0);
        strategyContract.recover(
            address(this), 
            collateralAvailable, 
            debtReclaimable, 
            priceRay,
            data
        );

        emit DebugLog("MPC: strategy recover() returned", 0);
        uint256 colAfter = collateralToken == address(0) ? address(this).balance : IERC20(collateralToken).balanceOf(address(this));
        uint256 debtAfter = asset.balanceOf(address(this));

        uint256 actualCol = 0;
        uint256 actualDebt = 0;

        if (collateralToken == address(asset)) {
            // Both are the same token (e.g. WETH). The total increase is actualCol.
            actualCol = colAfter > colBefore ? colAfter - colBefore : 0;
            actualDebt = 0; 
            emit DebugLog("MPC: Recovery same-token detected, totalCol", actualCol);
        } else {
            actualCol = colAfter > colBefore ? colAfter - colBefore : 0;
            actualDebt = debtAfter > debtBefore ? debtAfter - debtBefore : 0;
        }

        emit DebugLog("MPC: actualCol", actualCol);
        emit DebugLog("MPC: actualDebt", actualDebt);
        
        // 2. Distribute recovered amounts
        emit DebugLog("MPC: calling distributeRecoveredAmounts", 0);
        strategyContract.distributeRecoveredAmounts(
            address(this),
            msg.sender, // bot
            actualDebt, 
            address(asset),
            actualCol, 
            collateralToken
        );

        emit RecoveryExecuted(actualCol, actualDebt);

        // 3. Sweep ANY remaining balance in this contract to underwriterPool
        emit DebugLog("MPC: calling _sweepRemnant", 0);
        _sweepRemnant();
        emit DebugLog("MPC: _handleEmergencyExit done", 0);
    }

    function _sweepRemnant() internal {
        uint256 remAsset = asset.balanceOf(address(this));
        if (remAsset > 0) {
            asset.transfer(underwriterPool, remAsset);
        }
        if (address(this).balance > 0) {
            (bool success, ) = payable(underwriterPool).call{value: address(this).balance}("");
            // Don't revert on ETH sweep failure to avoid blocking recovery
        }
    }

    /**
     * @dev Strategy-facing method: Draws debt back from Maker to the buffer.
     */
    function reclaimDebt(uint256 amount) external onlyActiveStrategy {
        _reclaimDebt(amount);
    }

    /**
     * @dev Strategy-facing method: Withdraws collateral from Maker to the buffer.
     */
    function reclaimCollateral(uint256 amount) external onlyActiveStrategy {
        _reclaimCollateral(amount);
    }

    function reclaimDebtTo(address to, uint256 amount) external onlyActiveStrategy {
        _reclaimDebt(to, amount);
    }

    function reclaimCollateralTo(address to, uint256 amount) external onlyActiveStrategy {
        _reclaimCollateral(to, amount);
    }

    function approveUnderwriterPool(address token, uint256 amount) external onlyActiveStrategy {
        IERC20(token).approve(underwriterPool, amount);
    }

    function _reclaimDebt(uint256 amount) internal {
        _reclaimDebt(underwriterPool, amount);
    }

    function _reclaimDebt(address to, uint256 amount) internal {
        require(mechanism == Mechanism.RepayDebt, "Not RepayDebt mechanism");
        require(amount <= totalUsed, "Amount exceeds repaid debt");

        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        uint256 dart = (amount * 1e27) / rate;

        // 1. Borrow from CDP
        cdpManager.frob(cdpId, 0, int256(dart));
        
        // 2. Move DAI from Urn to MPC in Vat
        cdpManager.move(cdpId, address(this), amount * 1e27);

        // 3. Withdraw DAI from Vat to the destination
        _exitDai(to, amount);
        
        totalUsed -= amount;
        emit Reclaimed(amount);
    }

    function _reclaimCollateral(uint256 amount) internal {
        _reclaimCollateral(underwriterPool, amount);
    }

    function _reclaimCollateral(address to, uint256 amount) internal {
        cdpManager.frob(cdpId, -int256(amount), 0);
        cdpManager.flux(cdpId, address(this), amount);
        _exitGem(to, amount);
        
        emit Reclaimed(amount);
    }

    function _exitGem(uint256 amount) internal {
        _exitGem(underwriterPool, amount);
    }

    function _exitGem(address to, uint256 amount) internal {
        vat.hope(address(gemJoin));
        gemJoin.exit(to, amount);
    }

    function _exitDai(uint256 amount) internal {
        _exitDai(underwriterPool, amount);
    }

    function _exitDai(address to, uint256 amount) internal {
        vat.hope(address(daiJoin));
        daiJoin.exit(to, amount);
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
            if (amount == 0) return;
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
        _pullFunds(amount);
        address urn = cdpManager.urns(cdpId);
        bytes32 ilk = cdpManager.ilks(cdpId);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        uint256 dart = (amount * 1e27) / rate;
        
        asset.approve(address(daiJoin), amount);
        daiJoin.join(urn, amount);
        cdpManager.frob(cdpId, 0, -int256(dart));
        emit Injected(amount);
    }

    function _applyCollateral(uint256 amount) internal {
        emit DebugLog("MPC: _applyCollateral amount", amount);
        _pullFunds(amount);
        address urn = cdpManager.urns(cdpId);
        emit DebugLogAddr("MPC: urn", urn);
        
        // Ensure Vat permissions for Join and CDP Manager
        vat.hope(address(gemJoin));
        vat.hope(address(cdpManager));

        // Always use GemJoin interface (wad-based) if possible.
        // Even ETH-A join at 0x2f0b supports join(address, uint256) for WETH.
        emit DebugLog("MPC: calling gemJoin.join(urn, amount)", amount);
        asset.approve(address(gemJoin), amount);
        gemJoin.join(urn, amount);
        
        emit DebugLog("MPC: calling frob", 0);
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
        uint256 targetCollateralRAD = (targetHF * (art * rate) * mat) / (1e18 * 1e27);
        
        if (totalCollateralValueRAD <= targetCollateralRAD) return;

        uint256 excessValueRAD = totalCollateralValueRAD - targetCollateralRAD;
        uint256 ethToWithdraw = excessValueRAD / getCurrentPrice(ilk);
        
        uint256 deficit = targetAmount - currentBuffer;
        if (ethToWithdraw > deficit) ethToWithdraw = deficit;

        if (ethToWithdraw > 0) {
            cdpManager.frob(cdpId, -int256(ethToWithdraw), 0);
            
            // Move from urn.gem to mpc.gem in Vat
            cdpManager.flux(cdpId, address(this), ethToWithdraw);
            
            // Exit from vat.gem to mpc (WETH)
            vat.hope(address(gemJoin));
            gemJoin.exit(address(this), ethToWithdraw);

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
