# Changelog: Band Model Integration

This document tracks the code-level changes implemented to accommodate the Health Factor-based Dynamic Band model within the GBFR protocol.

## Core Smart Contracts

### [MODIFY] [UnderwriterPool.sol](../../contracts/UnderwriterPool.sol)
*   Implemented `calculateSurvivalBuffer` using iterative price drop math.
*   Updated `getPrice` to include `currentHF` risk assessment and utilization-based surge logic.
*   Standardized `buyProtection` to use Wad/Ray math correctly.

### [MODIFY] [GhostBuffer.sol](../../contracts/GhostBuffer.sol)
*   Added `protector` state variable for authorized capital management.
*   Implemented `spend()` and `reclaim()` functions to support bidirectional flow.
*   Added `totalUsed` tracking to measure protection efficacy.

### [MODIFY] [ProtectionContract.sol](../../contracts/ProtectionContract.sol)
*   Redesigned `protect()` as a bidirectional orchestrator.
*   Implemented `_injectToTarget` (Health Recovery) and `_reclaimToTarget` (Efficiency Gain).
*   **Refinement**: Restricted `_reclaimToTarget` to only pull funds if the Ghost Buffer is below its target capacity, ensuring borrowers retain control over surplus equity.
*   Added `refillVault()` to enable manual user refills via DSProxy bypass for simulation.
*   Standardized the contract on `RISK_FLOOR`, `TARGET_HF`, and `EFFICIENCY_CEILING` constants.

## Infrastructure & Interfaces

### [MODIFY] [IVat.sol](../../contracts/interfaces/IVat.sol) / [IJoin.sol](../../contracts/interfaces/IJoin.sol)
*   Added `frob`, `move`, `hope` to `IVat` for low-level collateral manipulation.
*   Added `exit` and `gem` to `IJoin` to support collateral withdrawal and reclamation.

## Simulation Framework

### [MODIFY] [borrower.ts](../../scripts/actors/borrower.ts)
*   Added `buy-protection` action that interacts with the `UnderwriterPool`.
*   Added `authorize-protector` to manage `GhostBuffer` permissions.
*   Added `refill-vault` to simulate proactive user management.

### [MODIFY] [bot.ts](../../scripts/actors/bot.ts)
*   Updated `check-health` to display Health Factor and current band status.
*   Updated `topup` to parse and log `RebalanceExecuted`, `Injected`, and `Reclaimed` events.

### [NEW] [advanced-demo.ts](../../scripts/scenarios/advanced-demo.ts)
*   Created a high-fidelity end-to-end integration test demonstrating the full Band Model lifecycle.

## Documentation

### [REBRAND] Protocol Name
*   Updated all pricing documentation (`current-model.md`, `band-model.md`, `userstory-current.md`, `userstory-band.md`) to use **GBFR** instead of Liquidax.

### [EXPAND] [userstory-band.md](../../docs/pricing/userstory-band.md)
*   Added verbose walkthroughs for **Auto Safety Refills** (Flash Swap backstop) and **Manual Refills** (Just-In-Time efficiency).
*   Added **Path C: The Bull Run** to demonstrate manual equity management and restricted reclaims.
