# Liquidation Protection: Pricing and Funding Models

This document describes the two primary models for pricing and funding a `GhostBuffer` for liquidation protection.

---

## 1. Manual Underwriting (Borrower-Priced)

In this model, the borrower takes the lead in setting the terms and attracting underwriters. It follows a "Fill or Kill" strategy to ensure capital efficiency.

### Key Characteristics
- **Borrower-Priced**: The borrower decides how much premium they are willing to pay and at what Health Factor (HF) they want protection to trigger.
- **HF Selection**: The protocol remains agnostic to HF targets. The UX can offer standardized "fixed slabs" (e.g., 1.1x, 1.2x, 1.5x) for simplicity, but the underlying protocol supports any HF specified by the borrower.
- **Open Participation**: Anyone (individuals, entities, or pools) can contribute collateral.
- **Fill or Kill**: The buffer must reach the `minimumBuffer` threshold within the `fillDuration` to be activated. If the goal isn't met, the capital is returned to underwriters.
- **Incentive Flexibility**: The borrower can increase the premium mid-flight to attract more capital if the buffer is filling slowly.

### Flow Diagram

```mermaid
sequenceDiagram
    participant B as Borrower
    participant GB as GhostBuffer Contract
    participant U as Underwriters (e.g., Pool Manager)
    
    B->>GB: Deploy with (Premium X, MinBuffer Y, Duration Z)
    Note over GB: Status: Pending
    U->>GB: Analyze risk & Deposit collateral
    alt Threshold reached within Duration
        Note over GB: Status: ACTIVATED
        GB-->>U: Claimable Premium
    else Deadline passed & Threshold NOT reached
        Note over GB: Status: KILLED
        U->>GB: Withdraw collateral
        B->>GB: Withdraw premium
    end
```

---

## 2. Instant Liquidity (Pool-Priced)

In this model, the pool manager sets parameters that balance protocol sustainability with underwriter returns. This is the foundation of the **Dynamic Band Model**.

### Key Characteristics
- **Dual-Fee Pricing**: The `UnderwriterPool` separates costs into:
    - **Protocol Fee (Daily)**: A fixed rate (e.g., 0.001 ETH/day) to cover infrastructure and automation.
    - **Underwriter APR**: A pro-rata interest rate (e.g., 15%) paid to LPs for the capital reserved.
- **The Gas Tank**: A portion of the Protocol Fee funds a local **Gas Tank** in the protection contract, paying out **Sentinel Bounties** for automated rescues.
- **Bidirectional Rebalancing**: Unlike static buffers, this model moves capital *in* to rescue and *out* to reclaim (refilling the buffer during market rallies).
- **Emergency Backstop**: If the buffer is exhausted, the model triggers an **Auto-Refill Flash Swap** (deleveraging) to keep the loan alive.

### Flow Diagram

```mermaid
sequenceDiagram
    participant B as Borrower
    participant UP as UnderwriterPool Contract
    participant PC as Protection Contract (Smart Wallet)
    
    B->>UP: buyProtection(Amount A, Duration D)
    Note over UP: Calculates Protocol Fee + APR Premium
    UP->>PC: Deploy & Fund Gas Tank + GhostBuffer
    Note over PC: Status: ACTIVE (Band: 1.10 - 1.15 - 1.20)
    UP-->>UP: APR Premium added to Pool Assets
```

---

## Model Comparison

| Feature | Manual Underwriting | Instant Liquidity (Band Model) |
| :--- | :--- | :--- |
| **Price Setter** | Borrower (Offer) | Pool Manager (Market Rates) |
| **Fee Structure** | Single Premium | **Dual-Fee** (Protocol + APR) |
| **Automation** | Passive (Trigger only) | **Active** (Rebalance + Backstop) |
| **Gas Handling** | Sentinel-paid (Speculative) | **Gas Tank** (Bounty Protected) |
| **Best For** | Long-tail / Illiquid assets | Mainstream CDP Efficiency (Maker/Aave) |

---

## 3. Post-Expiry & Fund Withdrawal

The lifecycle of a `GhostBuffer` concludes when its duration expires. Proper handling of funds at this stage is critical for capital efficiency.

### Expiry Workflow
1. **Protection Ends**: Once the `duration` has elapsed, the `GhostBuffer` is no longer active and cannot be triggered.
2. **Fund Availability**:
    - **Collateral**: All unused collateral (the principal deposited by underwriters) becomes "claimable."
    - **Premiums**: Any accrued premiums that haven't been claimed yet are also made available.
3. **Withdrawal Process**:
    - **Contributors**: Underwriters/LPs can withdraw their proportional share of collateral and premiums.
    - **Pool Context**: In an `UnderwriterPool`, the pool contract handles the withdrawal and reintegration of funds back into the pool's liquid assets, increasing the share value for all stakers.
    - **Borrower Refund**: In the event of a "Kill" (Fill or Kill failed), the borrower withdraws their full premium.
