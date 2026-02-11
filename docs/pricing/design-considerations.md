# Design Considerations: Advanced Pricing Mechanism

This document outlines the thinking and proposed logic for evolving the GBFR pricing mechanism to be more market-responsive and risk-aware.

## 1. Utilization-Based Surge Pricing

Currently, the price of protection is linear. This doesn't account for the "Scarcity" of pool liquidity. 

### The Problem
If a pool has 1000 ETH and 990 ETH are already deployed, the last 10 ETH are extremely valuable. The system should charge more to reflect this.

### Proposed Solution: The "Kink" Model
Borrowed from Aave and Compound, we define an **Optimal Utilization (`U_opt`)**.
- **Below `U_opt`**: The price increases slowly.
- **Above `U_opt`**: The price increases sharply (the "Surge").

**Formula Idea:**
`PremiumBase = BaseRate + (U_current > U_opt ? SurgeMultiplier * (U_current - U_opt) : StandardMultiplier * U_current)`

---

## 2. Health-Factor Risk Scaling

Currently, a borrower at 1.1 HF (very risky) pays the same `CollateralRate` as a borrower at 2.5 HF (very safe). This is economically inefficient for underwriters.

### The Problem
Underwriters take on more "Default Risk" (the risk that ETH price drops so fast the buffer is insufficient) when protecting low-HF positions.

### Proposed Solution: Risk Multipliers
The `CollateralRate` should be scaled by a **Risk Multiplier (`M_risk`)**.

**Formula Idea:**
`M_risk = 1 / (HF_current - LiquidationThreshold)`

- **High HF**: Multiplier approaches 1.
- **HF near Liquidation**: Multiplier increases exponentially.

---

## 3. Sentinel Execution Bounties

Currently, Sentinels pay gas to save users but get no direct reward. This works for "Self-Managed" underwriters but doesn't scale for a decentralized network of bots.

### Consideration
Should a portion of the `Premium` be reserved as an **Execution Bounty**?
- **Pros**: Guarantees fast execution even in high gas environments.
- **Cons**: Increases the total cost for the borrower.

### Design Choice
Reserve `X%` of the paid premium, held in the `GhostBuffer`, to be paid to `msg.sender` upon successful `protect()` execution.

---

## 4. Next Steps
1. Define the specific "Kink" values (e.g., 80% utilization).
2. Model the Risk Multiplier curve to ensure it doesn't price out users entirely during volatility.
3. Update `UnderwriterPool.sol` to track Global Utilization.
