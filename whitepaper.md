# GBFR: Guardian Buffer Flash Reserve Protocol

## Technical Whitepaper (Draft v0.3)

---

### Abstract

The **Guardian Buffer Flash Reserve (GBFR)** protocol introduces an on-chain **contingent capital** mechanism for liquidation resilience in decentralized finance. GBFR enables *Just-in-Time (JIT) collateralization* by decoupling safety buffers from active loan positions until the precise moment they are required. Rather than forcing borrowers to over-collateralize at all times, GBFR allows risk buffers to be provisioned externally and programmatically committed to a vault, activating only under predefined stress conditions. This approach reduces opportunity cost for borrowers while creating a scalable yield framework for capital contributors.

---

## 1. Introduction & Motivation

Most DeFi lending systems rely on continuous over-collateralization to remain solvent under volatility. While effective, this design introduces structural inefficiencies:

1. **Idle Capital:** Borrowers must lock excess collateral that produces limited or no yield, reducing capital efficiency.
2. **Operational Fragility:** During rapid market drawdowns, vaults may become unsafe faster than borrowers can react due to oracle delays, network congestion, or human latency.

GBFR addresses these constraints by introducing an externalized collateral buffer that is *cryptographically committed* to a vault but remains off-loan until explicitly required. This buffer can be activated automatically when a vault’s Health Factor (HF) crosses a predefined threshold, creating a responsive safety margin that is dormant under normal conditions and active only during stress.

---

## 2. Conceptual Framework: On-Chain Contingent Capital

**Contingent capital** refers to capital that is pre-committed but becomes active only when predefined stress conditions occur. In traditional finance, contingent capital instruments (e.g., contingent convertible bonds) automatically convert or deploy capital when institutional solvency metrics deteriorate.

GBFR implements contingent capital natively on-chain:

* Capital is escrowed by contributors in advance.
* Deployment conditions are deterministic and protocol-defined (e.g., HF thresholds).
* Activation is automated and non-discretionary.
* Capital remains off-balance-sheet for the borrower until triggered.

By introducing programmable contingent capital, GBFR transforms static over-collateralization into dynamic, conditional liquidity provisioning. This design improves capital efficiency while strengthening systemic resilience during volatility spikes.

---

## 3. System Overview

GBFR functions as an auxiliary layer that interfaces with existing lending protocols without modifying their core logic. It consists of four primary components:

---

### 3.1 GhostBuffer (gBuffer)

The **GhostBuffer** is the core primitive of GBFR. It represents a virtualized collateral commitment that is bound to a specific vault but not deposited into the underlying lending protocol until a trigger condition is met.

Key properties:

* Exists independently from the lending protocol
* Fully collateralized upfront
* Bound to a specific vault via cryptographic commitment
* Activates atomically when predefined risk thresholds are crossed

The GhostBuffer is “ghosted” because it has no effect on vault collateralization metrics until it is flashed in.

---

### 3.2 Underwriter Reserve Pool

The **Underwriter Reserve Pool** aggregates capital from contributors who allocate assets to fund GhostBuffers. These assets remain claimable, earning premiums in exchange for providing contingent liquidity.

The pool:

* Supplies collateral for multiple GhostBuffers
* Tracks proportional ownership and yield
* Reintegrates unused capital after buffer expiry

Contributors are not exposed to discretionary decisions; capital usage is governed entirely by deterministic on-chain rules.

---

### 3.3 Guardian Trigger Network

**Guardians** are autonomous trigger agents responsible for monitoring vault health and executing buffer activation.

Responsibilities include:

* Monitoring Health Factor thresholds
* Verifying trigger conditions
* Executing atomic collateral transfers

Guardians do not custody funds and do not make subjective decisions. Their role is limited to deterministic execution, and they are compensated for reliable triggering.

---

### 3.4 Protection Contract (Smart Wallet)

Each protected vault is controlled by a **Protection Contract**, a narrowly scoped smart wallet that can receive emergency collateral autonomously.

Key characteristics:

* Vault ownership is delegated to the contract
* Authority is limited to collateral injection and accounting
* Cannot initiate borrowing, withdrawals, or parameter changes

This design enables automated response without expanding the vault’s attack surface.

---

## 4. Buffer Provisioning Models

GBFR supports multiple provisioning mechanisms to accommodate different risk profiles and market conditions.

---

### 4.1 Manual Underwriting (Borrower-Defined)

In this model, the borrower defines buffer parameters and attracts capital directly.

Features:

* Borrower sets premium, duration, and trigger HF
* Buffer activates only if fully funded
* Unfunded buffers are canceled automatically

This approach is suitable for bespoke vaults, long-tail assets, or non-standard risk profiles.

---

### 4.2 Instant Liquidity (Pool-Defined)

This model allows borrowers to acquire buffers immediately using pre-priced liquidity from the reserve pool.

Features:

* Pool parameters define pricing and trigger thresholds
* Buffers activate instantly upon purchase
* Premiums accrue to pool contributors

This path prioritizes certainty and speed, making it suitable for fast-moving markets and standardized assets.

---

### 4.3 Model Comparison

| Feature           | Manual Underwriting | Instant Liquidity |
| ----------------- | ------------------- | ----------------- |
| Parameter Control | Borrower            | Pool              |
| Activation Time   | Conditional         | Immediate         |
| Customization     | High                | Standardized      |
| Capital Certainty | Variable            | High              |
| Best Use Case     | Bespoke risk        | Rapid deployment  |

---

## 5. End-to-End Operational Flow

### 5.1 Vault Onboarding and Delegation

1. **Open Loan:** Borrower opens a collateralized loan in a supported protocol.
2. **Create Protection Contract:** A Protection Contract is deployed for the vault.
3. **Delegate Vault Control:** Vault ownership is transferred to the Protection Contract.
4. **Attach GhostBuffer:** A GhostBuffer instance is bound to the vault.

---

### 5.2 Buffer Funding Modes

**Instant Funding Mode**

* Liquidity is sourced immediately from the Underwriter Reserve Pool.
* Buffer activates upon premium payment.

**Fill-or-Kill Funding Mode**

* Borrower defines premium, minimum buffer size, and funding duration.
* Contributors commit capital during the fill window.
* If minimum buffer is reached, the buffer activates.
* Otherwise, all funds and premiums are returned.

---

### 5.3 Collateral Deployment Logic

GhostBuffer collateral may be deployed via two execution patterns:

1. **Immediate Injection:** Full buffer is transferred atomically when trigger HF is breached.
2. **Iterative Injection:** Collateral is streamed in increments until target HF is reached or buffer is depleted.

The Protection Contract manages all accounting and state transitions.

---

## 6. Economic Outcomes and Settlement Cases

### 6.1 Case A: No Liquidation Event

* Underwriters receive premiums proportional to time-weighted collateral contribution.
* Underwriters withdraw full principal at expiry with no loss.
* Borrower retains all vault collateral.

---

### 6.2 Case B: No Liquidation, Buffer Critical to Solvency

At expiry:

* Borrower must restore vault HF using their own capital.
* If borrower fails, contributors may initiate expiry resolution funding to recover capital.

Resolution Execution Paths:

1. **Direct Capital Raise:** Underwriters or third-party creditors supply capital to stabilize or unwind the vault.

2. **Flash Loan Resolution:** A flash loan can be used to temporarily supply capital, unwind the vault, and atomically recover collateral within a single transaction. This enables permissionless, capital-efficient resolution without requiring long-term capital commitment from resolvers.

**Resolution Waterfall:**

1. Creditors receive collateral plus penalty pro-rata.
2. Underwriters receive principal plus penalty share pro-rata.
3. Borrower receives remaining collateral net of penalties.

---

### 6.3 Case C: Liquidation Event

* Underwriters retain earned time-weighted premiums.
* Unearned premium is refunded to the borrower.
* Underwriters forfeit deployed GhostBuffer collateral.

---

### 6.4 Accounting and Attribution

The GhostBuffer and Protection Contract perform deterministic accounting for:

* Time-weighted collateral contributions
* Pro-rata premium distribution
* Settlement waterfalls

---

## 7. Design Scope and Assumptions

GBFR reduces liquidation risk but does not eliminate it.

Explicit exclusions:

* Oracle failure or manipulation
* Extreme price gaps exceeding buffer capacity
* Governance-level attacks on underlying protocols

GBFR operates within these defined bounds and assumptions.

---

## 8. Conclusion

GBFR introduces programmable on-chain contingent capital as a foundational primitive for DeFi risk management. By externalizing safety buffers and activating them only under stress, GBFR increases capital efficiency while strengthening systemic robustness. The protocol is designed as modular infrastructure that integrates with existing lending systems and evolves alongside decentralized financial markets.
