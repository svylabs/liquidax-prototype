# Liquidation Protection: Pricing and Funding Models

This document describes the two primary models for pricing and funding a `GhostBuffer` for liquidation protection.

---

## 1. Manual Underwriting (Borrower-Priced)

In this model, the borrower takes the lead in setting the terms and attracting underwriters. It follows a "Fill or Kill" strategy to ensure capital efficiency.

### Key Characteristics
- **Borrower-Priced**: The borrower decides how much premium they are willing to pay.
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
- **Pool-Priced**: The `UnderwriterPool` manager defines a pricing function (Base Fee + Time-based Fee + Collateral-weighted Fee).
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
| **Price Setter** | Borrower (Premium Pool) | Pool Manager (Pricing Function) |
| **Funding Time** | Variable (Fill Duration) | Instant |
| **Certainty** | Conditional (Fill or Kill) | High (Guaranteed if Pool has liquidity) |
| **Manager Role** | Passive/Selective selection | Active pricing & automated sales |
| **Best For** | Bespoke loans, riskier assets | Fast-moving markets, standard loans |
