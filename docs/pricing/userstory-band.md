# User Story: The Dynamic Band Lifecycle

This document narrates the journey of Alice using the **Dynamic Band** model. This is GBFR's most advanced management strategy, designed to maximize capital efficiency by automating the flow between "active" collateral (in the vault) and "reserve" collateral (in the Ghost Buffer).

## Alice's Strategy: The "Lean & Protected" Loan
Alice has **10,000 DAI** debt. She wants to keep her personal collateral as liquid as possible. She chooses the **1.10 - 1.15 Band**:

*   **1.10 HF (Risk Floor)**: The bot injects capital to prevent liquidation.
*   **1.15 HF (Target Health)**: The goal state after any injection or recovery.
*   **1.20 HF (Efficiency Ceiling)**: The trigger to pull excess capital out for reserve or yield.

---

## 🏗️ Phase 1: Setup & Buffer Sizing

Alice starts with **5.5 ETH** ($13,750 value at $2,500/ETH).
At an 80% LTV threshold, her HF is: `($13,750 * 0.8) / 10,000 = 1.10`.

Alice is right on the edge. To be safe, she buys protection against **3 consecutive drops**. The `UnderwriterPool` calculates she needs a **0.81 ETH** buffer to survive 3 drops (each drop being a price fall that hits the 1.10 floor).

| Component | Amount | Ownership | Role |
| :--- | :--- | :--- | :--- |
| **Active Vault** | 5.50 ETH | Alice | Generates Debt |
| **Ghost Buffer** | 0.81 ETH | Underwriters (Leased) | Safety Reserve |

---

## 📉 Path A: The "Worst Case" (Exhaustion & Backstop)

In this scenario, Alice is asleep while a market spiral occurs.

### Event 1-3: Consuming the Buffer
1.  **Drop 1 ($2,391)**: Vault HF hits 1.10. Bot injects 0.26 ETH from Buffer.
2.  **Drop 2 ($2,287)**: Vault HF hits 1.10. Bot injects 0.27 ETH from Buffer.
3.  **Drop 3 ($2,188)**: Vault HF hits 1.10. Bot injects 0.28 ETH from Buffer.
    *   **Status**: Ghost Buffer is now **empty (0.00 ETH)**. Alice's vault is safe for now (HF 1.15), but her safety net is gone.

### Event 4: The Backstop (Auto Safety Refill)
The price drops again to **$2,093**. There is no ETH left in the Buffer.
1.  **Trigger**: HF < 1.10 AND Buffer = 0.
2.  **Action**: The Sentinel triggers a **Deleveraging Flash Swap**.
    *   A portion of Alice's collateral (~1.5 ETH) is sold into the market.
    *   The proceeds repay ~3,000 DAI of debt.
    *   **A surplus of ETH is returned to the Ghost Buffer**.
3.  **Outcome**: Alice's loan is smaller (7,000 DAI) and her HF is restored to 1.15. The Underwriters are fully repaid. Alice survived the crash without a 13% liquidation penalty.

---

## 🛠️ Path B: The "Proactive" User (Manual Anytime Refill)

In this scenario, Alice sees the market drop and decides to "reload" her protection.

### Event 1-2: Market Volatility
1.  **Drop 1 & 2**: Two injections happen. The Ghost Buffer is down to **0.28 ETH** (meaning it has "lost" 0.53 ETH to the vault).
2.  **Alice's Action**: Instead of locking more capital than needed, Alice calculates the **Recovery Gap**. She deposits exactly **0.53 ETH** into her vault.
3.  **The Rebalance**:
    *   Adding 0.53 ETH temporarily pushes her Vault HF above the **1.15 Target**.
    *   The system immediately **Reclaims** that same 0.53 ETH into the Buffer.
4.  **Result (Maximum Efficiency)**: 
    *   Alice's Vault returns to its lean **1.15 HF** state.
    *   The **Ghost Buffer is refilled to 100% (0.81 ETH)**.
    *   Alice has reset her 3-drop survival safety net using the *absolute minimum* capital necessary.

---

## 📈 Path C: The Bull Run (Idle Equity & Manual Optimization)

What happens when Alice's ETH grows in value?

### Market Rises to $3,500
1.  **Growth**: Alice's 5.5 ETH is now worth $19,250. Her HF is **1.54** (the "Idle Equity" zone).
2.  **Sentinel Policy**: 
    *   The Sentinel checks the **Ghost Buffer**.
    *   Since the Buffer is still at its full capacity (**0.81 ETH**), the Sentinel **does nothing**. It does not auto-reclaim funds because the safety reserve is already complete.
3.  **Alice's Notification**: 
    *   Alice receives a notification: *"Your loan is over-collateralized (HF 1.54). You have 1.35 ETH in Idle Equity."*
4.  **Manual Withdrawal**: 
    *   Alice understands that to be truly capital efficient, she shouldn't leave surplus ETH in her vault doing "nothing."
    *   She manually executes a withdrawal from her vault to bring it back down to her **1.15 HF Target**.
5.  **Result**: 
    *   Alice has **1.35 ETH** back in her wallet.
    *   Her loan remains fully protected by the **0.81 ETH Underwriter Buffer**.
    *   Alice has successfully "skimmed" her market gains without compromising her safety band.

---

## Final Comparison: Auto vs. Manual Refill

| Feature | Auto Safety Refill (Backstop) | Manual Safety Refill (Anytime) | Manual Equity Withdrawal |
| :--- | :--- | :--- | :--- |
| **Logic** | Reactive (Emergency) | Proactive (Safety Reset) | Proactive (Efficiency) |
| **Trigger** | HF < 1.10 & Buffer Empty | User adds funds to refill Buffer | User pulls surplus funds from Vault |
| **Mechanism** | Flash Swap (Sell) | Vault Deposit -> Reclaim | Vault Withdrawal |
| **Capital Goal** | Survival | Restore Safety Net | Recover Idle Equity |
