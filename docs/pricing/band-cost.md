# Detailed Cost Analysis: The $10,000 Safety Band

This document provides a comprehensive financial statement for Alice's loan position using the **Dynamic Band Model**. It covers the upfront costs, maintenance fees, and the specific financial outcomes for three different market scenarios.

## 1. Loan Parameters & Terms
Alice is opening a high-efficiency loan on MakerDAO (Base L2) with the following terms:

| Parameter | Value |
| :--- | :--- |
| **Debt Position** | 10,000 DAI |
| **Starting Collateral** | 5.50 ETH ($13,750 @ $2,500/ETH) |
| **Safety Plan** | 3-Drop Survival (0.81 ETH Buffer) |
| **Protection Duration** | 30 Days |
| **Underwriter APR** | 15.0% |

---

## 2. Upfront Capital Outlay (T=0)
Upon activation, Alice pays a single premium to fund the protocol and the underwriters.

| Component | Cost (ETH) | Recipient | Role |
| :--- | :---: | :--- | :--- |
| **Base Setup** | 0.0100 | Protocol | One-time contract initialization. |
| **Protocol Fee** | 0.0300 | Gas Tank | $0.001/day maintenance & sentinel monitoring. |
| **Risk Premium** | 0.0099 | Underwriters | 15% APR for the 0.81 ETH reservation. |
| **Total** | **0.0499** | | **~$125.00** (at $2,500/ETH) |

### The "Gas Tank" Utility
The **0.03 ETH Protocol Fee** is not just a fee; it is a prepaid budget for automation. It funds the **Sentinel Bounties** in the `ProtectionContract`.
*   Each rescue/rebalance pays **0.005 ETH** to the bot.
*   Alice's upfront payment covers **up to 6 automated actions** over the 30-day window.

---

## 3. Scenario Outcomes (The Full Tally)

### 📉 Path A: The Multi-Drop Crash (Exhaustion & Backstop)
The market drops 3 times. Alice is asleep. The Ghost Buffer is fully consumed.

*   **Bounties Paid**: 3 x 0.005 ETH = **0.015 ETH** (from Gas Tank).
*   **Buffer Injected**: 0.81 ETH (Moved to Alice's Vault).
*   **Backstop Event**: A 4th drop triggers a **Flash Swap**.
    *   Flash Swap Fee/Slippage: ~0.04 ETH.
    *   Sentinel Rescue Bounty: 0.01 ETH.
*   **Final Cost**: Alice lost some ETH to slippage, but her 10,000 DAI debt was reduced to 7,000 DAI.
*   **Comparison**: Alice paid **~0.10 ETH** total to survive. A standard 13% liquidation would have cost her **$1,300 (0.52 ETH)**.
*   **Outcome**: **80% Cheaper than Liquidation.**

### 🛠️ Path B: The Proactive User (Efficiency Reset)
The market drops 2 times. Alice sees her buffer is low and deposits 0.53 ETH of her own funds to reset.

*   **Bounties Paid**: 2 x 0.005 ETH = **0.010 ETH** (from Gas Tank).
*   **User Action**: Alice pays standard gas to deposit (~$2.00).
*   **Rebalance**: The system reclaims her deposit into the Buffer automatically.
*   **Final Cost**: Upfront Premium + Gas ≈ **0.051 ETH**.
*   **Outcome**: Alice's safety net is 100% restored for the remaining 30 days at **no extra premium cost.**

### 📈 Path C: The Bull Run (Yield & Skimming)
The market rises. No safety events occur. Alice withdraws her gains.

*   **Bounties Paid**: 0 ETH.
*   **Sentinel Action**: 0.
*   **User Action**: Alice withdraws 1.35 ETH surplus equity (~$2.00 gas).
*   **Final Cost**: Alice paid her **0.0499 ETH** premium.
*   **Outcome**: Alice's loan was protected for a month for **1.25% of her debt value**. She successfully locked in her market gains while the buffer remained "on standby."

---

## 4. Summary Table

| Metric | Crash (A) | Proactive (B) | Bull Run (C) |
| :--- | :--- | :--- | :--- |
| **Upfront Fee** | 0.05 ETH | 0.05 ETH | 0.05 ETH |
| **Sentinel Bounties** | 0.015 ETH | 0.010 ETH | 0.00 ETH |
| **Manual Gas** | 0.00 ETH | 0.001 ETH | 0.001 ETH |
| **Backstop Costs** | 0.05 ETH | 0.00 ETH | 0.00 ETH |
| **Total Protection Cost** | **~0.10 ETH** | **~0.051 ETH** | **~0.05 ETH** |
| **Debt Preserved?** | Yes | Yes | Yes |
| **Liquidation Avoided?**| Yes | Yes | N/A |
