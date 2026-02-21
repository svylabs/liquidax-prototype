# GBFR: Guardian Buffer Flash Reserve Protocol

## Technical Whitepaper (v0.5 - Dynamic Band Edition)

---

## Abstract

The **Guardian Buffer Flash Reserve (GBFR)** protocol introduces an on-chain mechanism for **dynamic first-loss capital buffers** to maximize capital efficiency in decentralized finance. GBFR allows borrowers to transition from passive over-collateralization to an active, **Bidirectional Rebalancing** model. 

By binding external underwriter capital to specific vaults, GBFR creates a risk-efficiency band (1.10 - 1.15 - 1.20 HF) that automatically injects liquidity during market drops and reclaims "Idle Equity" during price rallies. This ensures that borrowers can maintain lean positions with minimal trapped capital, while underwriters receive a market-driven APR for providing safety-on-demand.

---

## 1. Introduction & Motivation

Most DeFi lending systems rely on the "Safe Margin" problem: borrowers must lock 150-200% of their debt value to avoid liquidations during volatile price swings.

1. **Capital Inefficiency:** Billions in "Idle Equity" sit non-productively in vaults just to act as a buffer.
2. **Borrower Monitoring Burden:** Users must be "always-on" to sign collateral top-up transactions.
3. **Liquidation Cascades:** Fixed liquidation penalties (often 13%) destroy borrower value and amplify market volatility.

GBFR addresses these via an **Automated Safety Band**. Instead of self-funding the entire margin, borrowers lease a **Ghost Buffer** sized for specific survival stages (e.g., 3-drop protection).

---

## 2. Conceptual Framework: Dynamic Risk Transfer

GBFR moves beyond static buffers into **Active Liquidity Management**. It separates a borrower's position into three zones:

- **Safety Injection Zone (< 1.10 HF):** The system atomically moves capital from the Ghost Buffer to the Vault to restore health.
- **Goal State (1.15 HF):** The target equilibrium for all rebalancing actions.
- **Efficiency Reclamation Zone (> 1.20 HF):** The system pulls excess capital from the Vault back into the Ghost Buffer, resetting safety stages or allowing the borrower to "skim" gains.

---

## 3. System Components

### 3.1 GhostBuffer (gBuffer)
A vault-specific "Safety Tank" funded by underwriters. It serves as the primary reservoir for injection events and tracking total protection consumed.

### 3.2 Underwriter Reserve Pool
An aggregate pool where LPs stake ETH to earn premiums. The pool uses a **Pro-rata APR Model** to calculate premiums based on the duration of protection and capital reserved.

### 3.3 Guardian Sentinel Network
Autonomous agents that monitor Health Factors. Sentinels are incentivized by the **Sentinel Bounty Model**:
- **Gas Tank:** A portion of the protocol fee is prepaid into a contract-local "Gas Tank."
- **Success Bounty:** Sentinels receive a fixed ETH bounty (e.g., 0.005 ETH) upon successful execution, covering gas and providing a profit margin.

### 3.4 Protection Contract
The operational orchestrator (Smart Wallet) that manages the bidirectional flow between the Vault and the Ghost Buffer.

---

## 4. The Dual-Fee Pricing Model

GBFR pricing is designed for transparency and sustainability, separating infrastructure costs from capital yield.

| Fee Type | Payer | Role | Rate (Example) |
| :--- | :--- | :--- | :--- |
| **Protocol Fee** | Borrower | Infrastructure & Monitoring | 0.001 ETH / Day |
| **Underwriter APR**| Borrower | Capital Reservation Yield | 15.0% APR |
| **Setup Fee** | Borrower | One-time contract initialization| 0.010 ETH |

*Note: Protocol fees directly fund the "Gas Tank" to ensure automation is self-paying.*

---

## 5. End-to-End Operational Flow

### 5.1 Setup & Survival Math
Borrowers don't guess their buffer size. The system calculates the exact `SurvivalBuffer` needed to survive *N* consecutive price drops between the 1.10 and 1.15 HF marks.

### 5.2 The Bidirectional Rebalance
- **Injection**: Price drops -> HF < 1.10 -> Sentinel triggers injection -> Vault HF restored to 1.15.
- **Reclamation**: Price rises -> HF > 1.20 -> Sentinel triggers reclaim -> Buffer refilled to 100% capacity; safety stages reset.

---

## 6. Emergency Backstop: Auto-Refill Flash Swap

If a market decline is so severe that the **Ghost Buffer is exhausted**, GBFR triggers its fail-safe: the **Flash Swap Deleveraging**.

1. **Trigger**: HF < 1.10 AND Buffer Balance = 0.
2. **Action**: The system atomically borrows DAI, repays a portion of the vault debt, withdraws freed collateral, and sells it to repay the flash loan.
3. **Result**: The loan is reduced (deleveraged) to a safe 1.15 HF, and the excess collateral is returned to the Ghost Buffer to **refill the safety net**.

This "Auto-Refill" logic ensures the position is never left without a buffer, even during black-swan events.

---

## 7. Conclusion

GBFR v0.5 elevates the protocol from a "collateral tool" to a **Complete Financial Safety Layer**. By combining **APR-based underwriting**, **Autonomous Sentinel Bounties**, and **Bidirectional Banding**, GBFR allows DeFi participants to operate at peak capital efficiency without the looming threat of destructive liquidation penalties.
