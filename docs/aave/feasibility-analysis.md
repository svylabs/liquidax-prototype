# Feasibility Analysis: AAVE V3 Protection

This document evaluates the technical and economic feasibility of implementing Liquidax protection for AAVE V3 markets, specifically on Layer 2 networks like Base or Arbitrum.

## 1. Liquidation Mechanics (WETH/USDC)

AAVE V3 uses a "Health Factor" (HF) to determine the safety of a position.

- **Liquidation Threshold (LT)**: For WETH on AAVE V3 (Base), the LT is typically **85%**.
- **Health Factor (HF)**: $HF = \frac{\sum (\text{Collateral}_i \times \text{LT}_i)}{\text{Total Debt}}$.
- **Liquidation Forced at**: When $HF < 1.0$.

### Safety Margin Case Study
If Alice has $1,000 of WETH collateral and borrows $800 of USDC:
- **Max LTV**: 80% (Alice is at the limit of what she can borrow).
- **Current HF**: $\frac{1000 \times 0.85}{800} = 1.0625$.
- **Distance to Liquidation**: If the value of WETH drops from $1,000 to ~$941, her HF hits 1.0.
- **Liquidax Goal**: Inject collateral from the Ghost Buffer to restore HF to a target safety level (e.g., **1.10**).

## 2. Infrastructure Costs (Base/Arbitrum)

AAVE V3 is highly optimized for L2s. The cost of a "Rescue" operation is minimal compared to the liquidation penalty.

| Operation | Estimated Gas (Units) | Cost on Base/Arbitrum (USD) |
| :--- | :--- | :--- |
| **Approve Token** | ~45,000 | <$0.01 |
| **Supply (onBehalfOf)** | ~180,000 | <$0.03 |
| **Liquidation Penalty** | 5% of Debt | $40 (on $800 debt) |

> [!TIP]
> **Economic Advantage**: The cost to inject protective collateral ($0.03) is negligible compared to the $40+ loss Alice would incur from a liquidation. This makes Liquidax an essential "DeFi Insurance" for high-leverage traders.

## 3. Key Findings

1.  **Native "Supply on Behalf"**: AAVE V3's `supply` function natively supports `onBehalfOf`. This allows the `AaveProtectionContract` to top up any user's position without requiring permission or ownership transfer.
2.  **E-Mode Support**: If Alice is in "Efficiency Mode" (High LTV for correlated assets like WETH/wstETH), Liquidax can still monitor and protect the position, although the margins are much tighter.
3.  **Feasibility**: **EXCELLENT**. AAVE V3 is the ideal protocol for Liquidax due to its mature `onBehalfOf` mechanics and wide adoption on low-fee L2s.
