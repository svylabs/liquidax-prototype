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

In this model, the pool manager sets the pricing parameters, and borrowers buy protection "off the shelf." This provides immediate certainty to the borrower.

### Key Characteristics
- **Pool-Priced**: The `UnderwriterPool` manager defines a pricing function (Base Fee + Time-based Fee + Collateral-weighted Fee). While standard models are provided, managers can implement bespoke pricing logic.
- **HF Parameters**: Individual pools can set a "Target HF" or a "Minimum Target HF" they are willing to underwrite. The UI typically maps these to selectable slabs for the borrower.
- **Instant Execution**: The borrower pays the calculated premium and receives immediate funding from the pool's liquid assets.
- **Automated Deployment**: The `UnderwriterPool` contract automatically deploys and funds a new `GhostBuffer` instance for the borrower.
- **Immediate Activation**: Since the pool provides the full amount requested, the buffer is activated at the moment of creation.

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
    UP->>GB: Deploy & Fund (Amount A)
    Note over GB: Status: ACTIVATED (Instant)
    UP-->>UP: Premium P added to Pool Assets
    Note right of UP: Share price increases for stakers
```

---

## Model Comparison

| Feature | Manual Underwriting | Instant Liquidity |
| :--- | :--- | :--- |
| **Price Setter** | Borrower (via Premium Offer) | Pool Manager (via Pricing Model) |
| **HF Selection** | User-defined (UX slabs common) | Pool-defined (Standardized slabs) |
| **Funding Time** | Variable (Fill Duration) | Instant |
| **Certainty** | Conditional (Fill or Kill) | High (Guaranteed if Pool has liquidity) |
| **Manager Role** | Passive/Selective selection | Active pricing & automated sales |
| **Best For** | Bespoke loans, riskier assets | Fast-moving markets, standard loans |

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
