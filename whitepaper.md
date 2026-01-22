# GBFR: Guardian Buffer Flash Reserve Protocol

## Technical Whitepaper (Draft v0.2)

---

### Abstract

The **Guardian Buffer Flash Reserve (GBFR)** protocol introduces a capital‑efficient mechanism for liquidation resilience in decentralized finance. GBFR enables *Just‑in‑Time (JIT) collateralization* by decoupling safety buffers from active loan positions until the precise moment they are required. Rather than forcing borrowers to over‑collateralize at all times, GBFR allows risk to be provisioned externally and programmatically committed to a vault, activating only under predefined stress conditions. This approach reduces opportunity cost for borrowers while creating a scalable, yield‑generating framework for liquidity contributors.

---

### 1. Introduction & Motivation

Most DeFi lending systems rely on continuous over‑collateralization to remain solvent under volatility. While effective, this design introduces structural inefficiencies:

1. **Idle Capital:** Borrowers must lock excess collateral that produces limited or no yield, reducing capital efficiency.
2. **Operational Fragility:** During rapid market drawdowns, vaults may become unsafe faster than borrowers can react due to oracle delays, network congestion, or human latency.

GBFR addresses these constraints by introducing an externalized collateral buffer that is *cryptographically committed* to a vault but remains off‑loan until explicitly required. This buffer can be activated automatically when a vault’s Health Factor (HF) crosses a predefined threshold, creating a responsive safety margin that is dormant under normal conditions and active only during stress.

---

### 2. System Overview

GBFR functions as an auxiliary layer that interfaces with existing lending protocols without modifying their core logic. It consists of four primary components:

---

### 2.1 GhostBuffer (gBuffer)

The **GhostBuffer** is the core primitive of GBFR. It represents a virtualized collateral commitment that is bound to a specific vault but not deposited into the underlying lending protocol until a trigger condition is met.

Key properties:

* Exists independently from the lending protocol
* Is fully collateralized upfront
* Can only be deployed to a designated vault
* Activates atomically when predefined risk thresholds are crossed

The GhostBuffer is “ghosted” because it has no effect on the vault’s collateralization metrics until it is flashed in.

---

### 2.2 Underwriter Reserve Pool

The **Underwriter Reserve Pool** aggregates capital from contributors who allocate assets to fund GhostBuffers. These assets remain idle but claimable, earning premiums in exchange for providing emergency liquidity.

The pool:

* Supplies collateral for multiple GhostBuffers
* Tracks proportional ownership and yield
* Reintegrates unused capital after buffer expiry

Contributors are not exposed to discretionary decisions; capital usage is governed entirely by deterministic on‑chain rules.

---

### 2.3 Guardian Trigger Network

**Guardians** are autonomous trigger agents responsible for monitoring vault health and executing buffer activation.

Responsibilities include:

* Monitoring Health Factor thresholds
* Verifying trigger conditions
* Executing atomic collateral transfers

Guardians do not custody funds and do not make subjective decisions. Their role is limited to execution, and they are compensated for reliable, timely triggering.

---

### 2.4 Protection Contract (Smart Wallet)

Each protected vault is controlled by a **Protection Contract**, a narrowly scoped smart wallet that can receive emergency collateral autonomously.

Key characteristics:

* Vault ownership is delegated to the contract
* Authority is limited to collateral injection
* Cannot initiate borrowing, withdrawals, or parameter changes

This design enables automated response without expanding the vault’s attack surface.

---

### 3. Buffer Provisioning Models

GBFR supports multiple provisioning mechanisms to accommodate different risk profiles and market conditions.

---

### 3.1 Manual Underwriting (Borrower‑Defined)

In this model, the borrower defines buffer parameters and attracts capital directly.

Features:

* Borrower sets premium, duration, and trigger HF
* Buffer activates only if fully funded
* Unfunded buffers are canceled automatically

This approach is suitable for bespoke vaults, long‑tail assets, or non‑standard risk profiles.

**Lifecycle:**

* Buffer is deployed in a pending state
* Capital contributors deposit into the buffer
* If the minimum buffer is reached within the fill window, the buffer activates
* Otherwise, all funds are returned

---

### 3.2 Instant Liquidity (Pool‑Defined)

This model allows borrowers to acquire buffers immediately using pre‑priced liquidity from the reserve pool.

Features:

* Pool parameters define pricing and trigger thresholds
* Buffers activate instantly upon purchase
* Premiums accrue to pool contributors

This path prioritizes certainty and speed, making it suitable for fast‑moving markets and standardized assets.

---

### 3.3 Model Comparison

| Feature           | Manual Underwriting | Instant Liquidity |
| ----------------- | ------------------- | ----------------- |
| Parameter Control | Borrower            | Pool              |
| Activation Time   | Conditional         | Immediate         |
| Customization     | High                | Standardized      |
| Capital Certainty | Variable            | High              |
| Best Use Case     | Bespoke risk        | Rapid deployment  |

---

### 4. Operational Lifecycle

---

### 4.1 Activation

When a vault’s Health Factor falls below the configured trigger threshold:

1. A Guardian verifies the condition
2. The GhostBuffer collateral is transferred atomically
3. The vault’s collateralization is restored

This process is deterministic and does not rely on borrower intervention.

---

### 4.2 Expiry & Capital Reconciliation

Upon expiration:

* Buffers can no longer activate
* Unused collateral becomes claimable
* Accrued premiums are distributed

Capital is returned to contributors or reintegrated into the reserve pool, maintaining liquidity efficiency.

---

### 4.3 Fees & Incentives

Premiums are distributed among:

* Capital contributors
* Guardian operators
* The GBFR protocol treasury

Exact allocation formulas are parameterized and adjustable via governance.

---

### 5. Design Scope & Assumptions

GBFR is designed to reduce liquidation risk, not eliminate it entirely.

Explicit exclusions:

* Oracle failure or manipulation
* Extreme price gaps exceeding buffer size
* Governance‑level attacks on underlying protocols

GBFR improves resilience within defined operational bounds.

---

## 6. End-to-End Operational Flow

This section documents the lifecycle of a GBFR-enabled vault from loan origination to expiry and settlement.

### 6.1 Vault Onboarding and Contract Delegation

1. **Open Loan:** The borrower opens a standard collateralized loan position in a supported lending protocol.
2. **Create Protection Contract:** A GBFR Protection Contract is deployed for the vault. The contract is narrowly scoped to accept emergency collateral and execute accounting logic.
3. **Transfer Vault Ownership:** Ownership or control of the vault is delegated to the Protection Contract, enabling automated collateral injection.
4. **Attach GhostBuffer:** A GhostBuffer instance is cryptographically bound to the vault via the Protection Contract.

---

### 6.2 Buffer Funding Modes

After onboarding, the borrower selects a funding mode for the GhostBuffer.

**Instant Funding Mode**

* Liquidity is sourced immediately from the Underwriter Reserve Pool.
* The GhostBuffer is activated instantly upon premium payment.
* Trigger thresholds and pricing are defined by pool parameters.

**Fill-or-Kill Funding Mode**

* The borrower defines premium, minimum buffer size, and funding duration.
* Underwriters commit capital during the fill window.
* If the minimum buffer is reached within the duration, the buffer activates.
* If not reached, the buffer is canceled and all capital and premiums are returned.

---

### 6.3 Collateral Deployment Logic

GhostBuffer collateral may be deployed in two execution patterns:

1. **Immediate Injection:** The full GhostBuffer amount is transferred atomically to the vault when the trigger Health Factor (HF) threshold is breached.
2. **Iterative Injection:** Collateral is streamed in discrete increments until the vault HF reaches a predefined target level. This minimizes over-injection and preserves capital efficiency.

The Protection Contract and GhostBuffer manage all accounting, state transitions, and contributor balances.

---

## 7. Economic Outcomes and Settlement Cases

### 7.1 Case A: No Liquidation Event

**Outcome:** The vault remains solvent without GhostBuffer activation.

* Underwriters receive premiums proportional to their **time-weighted collateral contribution**.
* Underwriters withdraw their full principal at expiry with no loss.
* Borrower incurs only the paid premium and retains all vault collateral.

---

### 7.2 Case B: No Liquidation, Buffer Critical to Solvency

**Outcome:** Without the buffer, the vault would have been liquidated during the protection period.

At buffer expiry:

* Borrower must restore the vault Health Factor above required thresholds using their own capital.
* Underwriters gain the right to **initiate foreclosure funding** to recover their collateral.

**Foreclosure Settlement Waterfall:**

1. **Creditors** receive collateral plus penalty proportional to their capital contribution.
2. **Underwriters** receive principal plus a share of the penalty proportional to their collateral contribution.
3. **Borrower** receives any remaining collateral net of penalties.

This mechanism ensures underwriters are not structurally trapped in capital-inefficient buffers beyond expiry.

---

### 7.3 Case C: Liquidation Event Occurs

**Outcome:** The vault is liquidated despite GBFR activation.

* Underwriters retain earned time-weighted premiums.
* Any unearned or unused premium is refunded to the borrower.
* Underwriters forfeit their deployed GhostBuffer collateral used in liquidation.

---

### 7.4 Accounting and Attribution

All premium accrual, collateral contribution, and settlement calculations are performed by the GhostBuffer and Protection Contract.

Key accounting primitives:

* Time-weighted collateral accounting
* Pro-rata premium distribution
* Deterministic liquidation and foreclosure waterfalls

These mechanisms ensure transparent, non-discretionary capital allocation across all lifecycle states.

## 8. Conclusion

GBFR reframes liquidation management from static over‑collateralization to dynamic, conditional liquidity. By externalizing safety buffers and activating them only when required, the protocol increases capital efficiency while strengthening system‑wide robustness. GBFR is designed as a modular, composable layer that integrates with existing DeFi infrastructure and evolves alongside it.
