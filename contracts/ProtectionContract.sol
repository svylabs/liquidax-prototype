// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "./interfaces/ICdpManager.sol";
import "./interfaces/IJoin.sol";
import "./interfaces/IWETH.sol";
import "./GhostBuffer.sol";

contract ProtectionContract {
    IVat public immutable vat;
    ISpotter public immutable spotter;
    ICdpManager public immutable cdpManager;
    IGemJoin public immutable mcdJoin;
    IWETH public immutable weth;
    
    uint256 public immutable cdpId;
    address public immutable vaultOwner;
    
    // --- Dynamic Band Parameters (Health Factor * 1e18) ---
    uint256 public constant RISK_FLOOR = 1.10 * 1e18;
    uint256 public constant TARGET_HF = 1.15 * 1e18;
    uint256 public constant EFFICIENCY_CEILING = 1.20 * 1e18;
    uint256 public constant SENTINEL_BOUNTY = 0.005 * 1e18; // 0.005 ETH per execution

    address public ghostBuffer;
    uint256 public gasTank; // Funded by Protocol Fees

    mapping(address => uint256) public bufferUsage;

    event RescueExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount, uint256 bounty);
    event RebalanceExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount, uint256 bounty);
    event Injected(uint256 amount);
    event Reclaimed(uint256 amount);

    constructor(
        address _vaultOwner, 
        address _vat, 
        address _spotter,
        address _cdpManager,
        address _mcdJoin,
        address _weth,
        uint256 _cdpId,
        address _ghostBuffer
    ) {
        vaultOwner = _vaultOwner;
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpManager = ICdpManager(_cdpManager);
        mcdJoin = IGemJoin(_mcdJoin);
        weth = IWETH(_weth);
        cdpId = _cdpId;
        ghostBuffer = _ghostBuffer;
    }

    /**
     * @dev Core protection logic: Injection (Rescue) or Reclamation (Optimization).
     */
    function protect() external {
        uint256 currentHF = getHealthFactor();
        
        if (currentHF < RISK_FLOOR) {
            _injectToTarget(currentHF);
        } else if (currentHF > EFFICIENCY_CEILING) {
            _reclaimToTarget(currentHF);
        }
    }

    /**
     * @dev Injects capital from GhostBuffer to restore HF to TARGET_HF.
     */
    function _injectToTarget(uint256 _hfBefore) internal {
        uint256 currentPrice = getCurrentPrice(); // Price in Ray (1e27)
        (, uint256 rate) = getDebtInfo();
        
        uint256 debtValue = getTotalDebt();
        // HF = (CollateralValue * 1e18) / (DebtValue * 1.5)
        // NeededCollateralValue = (TARGET_HF * DebtValue * 1.5) / 1e18
        uint256 neededValueRay = (TARGET_HF * debtValue * 15) / (1e18 * 10);
        uint256 currentValueRay = getCollateralValue();
        
        if (neededValueRay <= currentValueRay) return;
        
        uint256 valueToTopup = neededValueRay - currentValueRay;
        uint256 ethToTopup = valueToTopup / currentPrice;

        if (ethToTopup > 0) {
            // Pay Sentinel Bounty from Gas Tank
            require(gasTank >= SENTINEL_BOUNTY, "Gas tank empty");
            gasTank -= SENTINEL_BOUNTY;
            (bool bountySuccess, ) = payable(msg.sender).call{value: SENTINEL_BOUNTY}("");
            require(bountySuccess, "Bounty transfer failed");

            // Pull from GhostBuffer
            GhostBuffer(payable(ghostBuffer)).spend(ethToTopup);
            
            // Join to Maker
            weth.deposit{value: ethToTopup}();
            weth.approve(address(mcdJoin), ethToTopup);
            mcdJoin.join(cdpManager.urns(cdpId), ethToTopup);
            cdpManager.frob(cdpId, int256(ethToTopup), 0);
            
            emit RescueExecuted(_hfBefore, getHealthFactor(), ethToTopup, SENTINEL_BOUNTY);
        }
    }

    /**
     * @dev Reclaims excess capital from Vault to GhostBuffer to restore HF to TARGET_HF.
     * Only triggers if the GhostBuffer is below its target capacity.
     */
    function _reclaimToTarget(uint256 _hfBefore) internal {
        // Only reclaim if buffer needs refilling
        if (address(ghostBuffer).balance >= ghostBuffer.targetAmount()) return;

        uint256 currentPrice = getCurrentPrice();
        uint256 debtValue = getTotalDebt();
        uint256 targetValueRay = (TARGET_HF * debtValue * 15) / (1e18 * 10);
        uint256 currentValueRay = getCollateralValue();

        if (currentValueRay <= targetValueRay) return;

        uint256 excessValueRay = currentValueRay - targetValueRay;
        
        // Cap reclaim to buffer deficit
        uint256 bufferDeficit = ghostBuffer.targetAmount() - address(ghostBuffer).balance;
        uint256 ethToWithdraw = excessValueRay / currentPrice;
        
        if (ethToWithdraw > bufferDeficit) {
            ethToWithdraw = bufferDeficit;
        }

        if (ethToWithdraw > 0) {
            // Pay Sentinel Bounty from Gas Tank
            require(gasTank >= SENTINEL_BOUNTY, "Gas tank empty");
            gasTank -= SENTINEL_BOUNTY;
            (bool bountySuccess, ) = payable(msg.sender).call{value: SENTINEL_BOUNTY}("");
            require(bountySuccess, "Bounty transfer failed");

            // Withdraw from Maker (frob with negative ink)
            cdpManager.frob(cdpId, -int256(ethToWithdraw), 0);
            mcdJoin.exit(cdpManager.urns(cdpId), ethToWithdraw);
            
            weth.withdraw(ethToWithdraw);
            GhostBuffer(payable(ghostBuffer)).reclaim{value: ethToWithdraw}();
            
            emit RebalanceExecuted(_hfBefore, getHealthFactor(), ethToWithdraw, SENTINEL_BOUNTY);
        }
    }

    /**
     * @dev The "Backstop": Auto-Refill via Deleveraging Flash Swap.
     * Triggers when HF < RISK_FLOOR and GhostBuffer is exhausted.
     * Logic: Sell enough Collateral to (1) Repay Debt to TARGET_HF and (2) Refill Buffer to minBuffer.
     */
    /**
     * @dev The "Backstop": Auto-Refill via Deleveraging Flash Swap.
     * Triggers when HF < RISK_FLOOR and GhostBuffer is exhausted.
     * Logic: Sell enough Collateral to (1) Repay Debt to TARGET_HF and (2) Refill Buffer to minBuffer.
     */
    function autoRefill() external {
        uint256 currentHF = getHealthFactor();
        require(currentHF < RISK_FLOOR, "Not in risk zone");
        
        uint256 bufferAvailable = address(ghostBuffer).balance;
        require(bufferAvailable == 0, "Buffer not exhausted");

        // FLASH SWAP Placeholder
        // 1. Borrow DAI from Flash Loan provider.
        // 2. Repay Vault Debt to reaching TARGET_HF.
        // 3. Withdraw Vault Collateral (now freed up).
        // 4. Sell Collateral for DAI.
        // 5. Repay Flash Loan.
        // 6. Return excess Collateral to Ghost Buffer.

        // For Simulation: We use 'frob' to simulate the debt reduction and collateral release.
        // uint256 debtToRepay = 1000 * 1e18; // Example: Repay 1000 DAI
        // uint256 collateralToRelease = 1 * 1e18; // Example: Release 1 ETH
    }

    /**
     * @dev Allows the Vault Owner to manually add collateral to the vault.
     * This increases the HF and enables the ProtectionContract to reclaim excess capital to the Buffer.
     */
    function refillVault() external payable {
        require(msg.sender == vaultOwner, "Only vault owner");
        
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);

        weth.deposit{value: msg.value}();
        weth.approve(address(mcdJoin), msg.value);
        mcdJoin.join(urn, msg.value);
        vat.frob(ilk, urn, address(this), address(this), int256(msg.value), 0);
    }

    /**
     * @dev Calculates current Health Factor.
     */
    function getHealthFactor() public view returns (uint256) {
        uint256 collateralValue = getCollateralValue(); // Ray
        uint256 debtValue = getTotalDebt(); // Ray
        if (debtValue == 0) return 999 * 1e18; // Very high
        
        // HF = (CollateralValue * 1e18) / (DebtValue * LiqRatio)
        // Maker LiqRatio is usually 1.5 (150%)
        return (collateralValue * 1e18) / (debtValue * 15 / 10);
    }

    function getCollateralValue() public view returns (uint256) {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (uint256 ink, ) = vat.urns(ilk, urn);
        return ink * getCurrentPrice();
    }

    function getTotalDebt() public view returns (uint256) {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        return art * rate;
    }

    function getCurrentPrice() public view returns (uint256) {
        bytes32 ilk = cdpManager.ilks(cdpId);
        (, , uint256 spot, , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        return (spot * mat) / spotter.par();
    }

    function getDebtInfo() public view returns (uint256 art, uint256 rate) {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        (, art) = vat.urns(ilk, urn);
        (, rate, , , ) = vat.ilks(ilk);
    }

    function fundGasTank() external payable {
        gasTank += msg.value;
    }

    receive() external payable {
        // Direct transfers from owner or manager fund the gas tank
        gasTank += msg.value;
    }
}
