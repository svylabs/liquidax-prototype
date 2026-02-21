# User Story: Liquidation Protection (Capital Efficiency Model)

This document narrates how Alice uses GBFR to optimize her capital while protecting a **10,000 DAI** debt.

## Phase 1: The Optimization Problem
Alice has **20 ETH** ($50,000 at **$2,500/ETH**) and wants to borrow **10,000 DAI**.

### Scenario A: The "Traditional" Way (Low Efficiency)
- **Vault Collateral**: 20 ETH ($50,000).
- **Debt**: 10,000 DAI.
- **CR**: 500%.
- **Liquidation Price (150%)**: **$750**.
- **Result**: Alice is safe down to $750, but all 20 ETH are "trapped" in the vault. 

### Scenario B: The GBFR Way (High Efficiency)
Alice wants the same safety ($750 survival) but wants to withdraw as much of her ETH as possible to stake in a yield aggregator.

1.  **Requirement**: To survive $750 price with 10,000 DAI debt (at 150% CR), the vault must contain **13.33 ETH** ($10,000 total / 750 / 1.5... no, math is: `Debt * 1.5 / Price` = `10000 * 1.5 / 750 = 20 ETH`).
    - *Correction*: To survive **$750** with 10k debt, you actually *need* 20 ETH original collateral.
2.  **Alice's Pivot**: Alice decides she actually only needs to survive a drop to **$1,250** (a 50% crash) with her *own* capital, and use the Ghost Buffer for anything deeper.
3.  **The "Safety Floor" Calculation**:
    - **Goal**: Survive a drop to **$750**.
    - **Total ETH needed in Vault at $750**: 20 ETH.
    - **Alice's Vault Contribution**: Alice keeps **12 ETH** in her vault.
        - At $2,500, CR = (12 * 2500) / 10000 = 300%.
        - At $750, her 12 ETH is only worth $9,000 (90% CR). She would be liquidated way before this.
    - **Ghost Buffer Contribution**: Alice needs a buffer of **8 ETH**.
        - If price hits the trigger (e.g., $1,250), the Sentinel injects the buffer.
        - **Total Collateral becomes 20 ETH**.
        - Alice is now safe down to $750.

## Phase 2: Costs & Balances
Alice pays a premium to "lease" 8 ETH of protection from underwriters.

| Contract | Role | ETH Balance | Source |
| :--- | :--- | :--- | :--- |
| **Alice's Vault** | Active Collateral | **12 ETH** | Alice's Own |
| **Alice's Wallet** | Freed Capital | **8 ETH** | Alice's Own (Now earnable) |
| **Ghost Buffer** | Safety Net | **8 ETH** | **Underwriters** |

- **Premium**: Calculated on the **8 ETH** buffer size.
- **Outcome**: Alice has effectively "doubled" her 8 ETH. She has 8 ETH in her pocket earning yield, and 8 ETH in a buffer protecting her loan.

## Phase 4: The "Hard Floor" Problem (Price drops to $749)

To answer your question: **Yes, the loan would be liquidated at $749.**

In the simple 1-time injection model described above:
1.  **At $750**: Alice has 20 ETH. Value = $15,000. CR = 150%. (She is safe by a hair).
2.  **At $749**: Alice has 20 ETH. Value = $14,980. CR = **149.8%**.
3.  **Result**: MakerDAO liquidates the vault. Alice loses 13% ($1,300) and her position is closed.

### The Design Improvement: The "Safety Margin"
To prevent "Liquidation at $749", Alice must target a **Safety CR** higher than the protocol minimum (e.g., 200% instead of 150%).

#### Revised Rescue Math ($1,250 Trigger):
- **Alice's Goal**: Survive $750 with a **Safety Margin** (e.g., be at 180% CR even at $750).
- **Required ETH at $750**: `(10000 * 1.8) / 750` = **24 ETH**.
- **Alice's Vault**: 12 ETH.
- **Needed Ghost Buffer**: **12 ETH**.

#### Result at $749:
- **Collateral**: 24 ETH.
- **Value**: `24 * 749` = $17,976.
- **CR**: **179.7%**.
- **Outcome**: Alice is safely above the 150% line.

---

## Summary of Pricing Implications
The "Price Floor" is a function of the **Buffer Size**.
- If Alice wants to survive $750 (with 10k debt), she must lease **8 ETH** (Hard Floor).
- If Alice wants to survive $750 *comfortably* (with a 20% margin), she must lease **12 ETH**.

**Underwriter Cost**: Higher buffer = Higher premium.
**Borrower Benefit**: Higher buffer = Lower survival price / higher comfort.
