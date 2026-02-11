# Advanced Pricing and Safety Refill Logic (Band Model)

The **Band Model** represents an evolution in GBFR protection, moving from static collateral ratios to a dynamic, bidirectional efficiency engine driven by Health Factors (HF).

## Core Concepts

### 1. The Dynamic Band
Loans are managed within a defined risk-efficiency band:
*   **RISK_FLOOR (1.10 HF)**: The lower bound trigger. Capital is injected from the Ghost Buffer to restore safety.
*   **TARGET_HF (1.15 HF)**: The optimal state the system aims to maintain after any rebalancing action.
*   **EFFICIENCY_CEILING (1.20 HF)**: The upper bound trigger. Excess capital is reclaimed from the vault to the Ghost Buffer to optimize borrower collateral usage and refill safety stages.

### 2. Survival Buffer Math
The amount of capital required for protection is calculated based on the borrower's desire to survive $N$ sequential price drops.
*   **Math**: `Injection = (Delta_HF * Debt) / (Price_Lower * LTV_Threshold)`
*   This ensures the borrower only leases the exact amount of capital needed for their specific risk profile.

### 3. Surge Pricing (Utilization-Based)
The `UnderwriterPool` implements a kinked interest rate model:
*   **Base Rate**: Flat entry fee.
*   **Risk Multiplier**: Higher premiums for borrowers starting closer to the liquidation line.
*   **Utilization Surge**: If pool liquidity is low (utilization > 80%), premiums increase exponentially to attract more underwriters.

## Safety Refill Strategies

The system distinguishes between three types of "Refills":

| Type | Trigger | Mechanic | Result |
| :--- | :--- | :--- | :--- |
| **Manual "Anytime" Refill** | User choice | User adds ETH to vault | HF exceeds 1.20; `ProtectionContract` reclaims funds to Ghost Buffer, resetting safety stages. |
| **Auto-Injection** | HF < 1.10 | Buffer sends ETH to vault | HF restored to 1.15; one "Safety Stage" consumed. |
| **Auto-Refill Backstop** | HF < 1.10 & Buffer Empty | Flash Swap Deleveraging | Sells portion of collateral to repay debt and refill buffer to 100%. |

> [!TIP]
> Borrowers should be encouraged to perform **Manual Refills** during market lulls to avoid the higher slippage and costs associated with the **Auto-Refill Backstop**.
