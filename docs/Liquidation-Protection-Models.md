# Liquidation Protection: Pricing and Funding Models

This document describes the two primary models for pricing and funding a `GhostBuffer` for liquidation protection.

---

## 1. Manual Underwriting (Borrower-Priced)

In this model, the borrower takes the lead in setting the terms and attracting underwriters. It follows a "Fill or Kill" strategy to ensure capital efficiency.

### Key Characteristics
- **Borrower-Priced**: The borrower decides how much premium they are willing to pay and at what Health Factor (HF) or Collateral Ratio (CR) they want protection to trigger.
- **Mechanism**: Instead of injecting collateral, the buffer capital (usually the borrowed asset like DAI or USDC) is used to **repay the debt**, thereby increasing the HF/CR.
- **HF Selection**: The protocol remains agnostic to HF targets. The UX can offer standardized "fixed slabs" (e.g., 1.1x, 1.2x, 1.5x) for simplicity, but the underlying protocol supports any HF specified by the borrower.
- **Open Participation**: Anyone (individuals, entities, or pools) can contribute to the buffer.
- **Fill or Kill**: The buffer must reach the `minimumBuffer` threshold within the `fillDuration` to be activated. If the goal isn't met, the capital is returned to underwriters.

### Flow Diagram

```mermaid
sequenceDiagram
    participant B as Borrower
    participant GB as GhostBuffer Contract
    participant U as Underwriters (e.g., Pool Manager)
    
    B->>GB: Deploy with (Premium X, MinBuffer Y, Duration Z)
    Note over GB: Status: Pending
    U->>GB: Analyze risk & Deposit buffer assets (e.g. DAI)
    alt Threshold reached within Duration
        Note over GB: Status: ACTIVATED
        GB-->>U: Claimable Premium
    else Deadline passed & Threshold NOT reached
        Note over GB: Status: KILLED
        U->>GB: Withdraw assets
        B->>GB: Withdraw premium
    end
```

---

## 2. Instant Liquidity (Pool-Priced)

In this model, the pool manager sets the pricing parameters, and borrowers buy protection "off the shelf." This provides immediate certainty to the borrower.

### Key Characteristics
- **Pool-Priced**: The `UnderwriterPool` manager defines a pricing function.
- **Debt Repayment**: The pool holds the borrowed asset. When protection triggers, it repays the loan on behalf of the user.
- **HF Parameters**: Individual pools can set a "Target HF" or a "Minimum Target HF" they are willing to underwrite.
- **Instant Execution**: The borrower pays the premium and receives immediate funding from the pool's liquid assets.
- **Automated Deployment**: The `UnderwriterPool` contract automatically deploys and funds a new `GhostBuffer` instance for the borrower.

### Flow Diagram

```mermaid
sequenceDiagram
    participant B as Borrower
    participant UP as UnderwriterPool Contract
    participant GB as New GhostBuffer
    
    Note over UP: Manager sets PricingParams
    B->>UP: getPrice(Amount A, Duration D)
    UP-->>B: Premium P
    B->>UP: buyProtection(Amount A, Duration D) + Premium P
    UP->>GB: Deploy & Fund Buffer (Amount A)
    Note over GB: Status: ACTIVATED (Instant)
    UP-->>UP: Premium P added to Pool Assets
```

---

## Model Comparison

| Feature | Manual Underwriting | Instant Liquidity |
| :--- | :--- | :--- |
| **Price Setter** | Borrower (via Premium Offer) | Pool Manager (via Pricing Model) |
| **Mechanism** | Debt Repayment (Buffer Assets) | Debt Repayment (Pool Assets) |
| **HF Selection** | User-defined | Pool-defined |
| **Funding Time** | Variable (Fill Duration) | Instant |
| **Certainty** | Conditional (Fill or Kill) | High (Guaranteed if Pool has liquidity) |

---

## 3. Post-Expiry & Fund Withdrawal

The lifecycle of a `GhostBuffer` concludes when its duration expires.

### Expiry Workflow
1. **Protection Ends**: Once the `duration` has elapsed, the `GhostBuffer` is no longer active.
2. **Fund Availability**:
    - **Buffer Assets**: All unused assets (the principal deposited by underwriters) become "claimable."
    - **Premiums**: Any accrued premiums are made available.
3. **Withdrawal Process**:
    - **Contributors**: Underwriters/LPs withdraw their proportional share of assets and premiums.
    - **Pool Context**: The `UnderwriterPool` reclaims funds and reintegrates them into liquid assets.
