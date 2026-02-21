# Changelog: Band Model Integration

This document tracks the code-level changes implemented to accommodate the Health Factor-based Dynamic Band model within the GBFR protocol.

## Core Smart Contracts

### [MODIFY]- [x] Create `docs/pricing/band-pricing.md` with economic walkthroughs <!-- id: 24 -->
- [x] Create `docs/pricing/band-cost.md` with $10k detailed analysis <!-- id: 26 -->
- [x] Create `docs/pricing/band-value.md` with value analysis for 3 parties <!-- id: 27 -->
- [x] Refactor `UnderwriterPool.sol` to use Dual-Fee (Protocol + APR) pricing <!-- id: 25 -->
*   Implemented `calculateSurvivalBuffer` using iterative price drop math.
*   **Refactor**: Migrated to a **Dual-Fee Pricing Model**. Separated costs into a fixed **Protocol daily fee** (0.001 ETH/day) and an APR-based **Underwriter Return**.
*   Updated `getPrice` to combine Base Fee, Protocol Fee, and Pro-rata APR Premium.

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

### [NEW] [band-pricing.md](../../docs/pricing/band-pricing.md)
*   Created a detailed economic walkthrough attaching specific ETH prices and premiums to Alice's journey.
*   Documented the transition to the **Pro-rata APR Model**, replacing risk multipliers with standard daily-calculated rates.
*   Documented the cost comparison of the Emergency Backstop.

### [NEW] [band-cost.md](../../docs/pricing/band-cost.md)
*   Provided a "Statement of Costs" for a $10,000 loan over 30 days.
*   Detailed the upfront $125 outlay and the specific financial outcomes for Crash ( Path A), Proactive (Path B), and Bull Run (Path C) scenarios.

### [NEW] [band-value.md](../../docs/pricing/band-value.md)
*   Analyzed the value proposition for Borrowers, Underwriters, and the Protocol.
*   Quantified **Alice's Net Cost**, factoring in yield from unlocked capital (32% liquidity gain).
*   Addressed the **Race Condition** liquidation risk and protocol-level mitigations.
*   Projected a **$18M ARR** for the protocol based on a $1B SOM adoptation.

### [NEW] [faq.md](../../docs/pricing/faq.md)
*   Created a project FAQ addressing common technical and economic questions.
*   Detailed the definition of **Dynamic First-Loss Capital Buffers**.
*   Explained the **Sentinel Bounty Model** and the **Dual-Fee** rationale.
