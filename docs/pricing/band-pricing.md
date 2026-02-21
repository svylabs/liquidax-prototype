# Band Pricing: Economics of the Safety Band

In the GBFR Protocol, pricing is not a flat fee. It is a dynamic assessment of **Market Risk** and **Capital Utilization**. This document works through the pricing of the "Dynamic Band" model using Alice's scenarios.

## How Gas Gets Paid: The Sentinel Bounty

One of the unique challenges of the GBFR Protocol is that rebalancing must happen automatically, even when Alice is offline. Alice initiates the setup, but the Sentinel initiates the rescue.

### 1. The "Gas Tank" Mechanism
When Alice pays her **Protocol Fee** (0.001 ETH/day), a portion of those funds is routed into her `ProtectionContract`'s **Gas Tank**.
*   **Initial Fund**: For a 30-day window, Alice funds the tank with **0.03 ETH**.
*   **Success Bounty**: Every time a Sentinel calls `protect()`, the contract pays them a **0.005 ETH Success Bounty**.
*   **Result**: The Sentinel is incentivized to pay the gas out of their own pocket because the bounty covers the gas cost + a small profit margin.

### 2. Why this is superior:
| Model | User Experience | Cost Efficiency | Reliability |
| :--- | :--- | :--- | :--- |
| **Traditional Margin Call** | User must be online to sign. | Variable gas (Urgent). | High risk of failure. |
| **GBFR Sentinel Model** | Set-and-forget (Alice can sleep). | Prepaid gas bounty (Fixed). | Bots compete for bounty (Very High). |

> [!TIP]
> This "Just-In-Time" gas payment ensures that Alice's position is protected 24/7 without her needing to maintain an active hot wallet or monitor gas prices constantly.

---

## Scenario 1: The Initial Purchase (Setup)
The `UnderwriterPool` uses the following parameters for its "Instant Liquidity" pricing:

| Parameter | Value | Definition |
| :--- | :--- | :--- |
| **Base Fee** | 0.01 ETH | A flat, one-time setup fee paid upon initializing the protection. |
| **Protocol Fee** | 0.001 ETH/day | Monthly maintenance fee to keep the protection contract active. |
| **Underwriter APR** | 15% (1500 bps) | The annual percentage rate paid to the peer-to-peer liquidity provider. |
| **Optimal Utilization** | 80% (Kink Point) | The target pool balance. If >80% is used, rates increase. |
| **Surge APR** | 2x (20000 bps) | The multiplier applied to the APR when the pool is in a surge state. |

---

## Scenario 1: The Initial Purchase (Setup)
Alice wants survival protection for **3 drops** over **30 days**.
Her calculated buffer need is **0.81 ETH**.

### 1. Dual Cost Components
The system splits her costs into two categories:
*   **Protocol Maintenance**: Fixed costs to run the contract and monitor the vault.
*   **Underwriter Yield**: Variable cost based on the capital size and market risk.

### 2. Premium Components
| Item | Formula | Calculation | Cost |
| :--- | :--- | :--- | :--- |
| **Base Fee** | Fixed | One-time payment | 0.0100 ETH |
| **Protocol Fee** | `DailyRate * Days` | `0.001 * 30` | 0.0300 ETH |
| **Underwriter Premium** | `Pro-rata APR` | `(0.81 * 15% * 30/365)` | 0.0099 ETH |
| **Total Premium** | Sum | `0.01 + 0.03 + 0.0099` | **0.0499 ETH** |

> [!NOTE]
> Alice now sees exactly where her money goes. She pays for the **Infrastructure** (Protocol Fee) and the **Leased Capital** (Underwriter Premium) separately. This dual-fee structure provides transparency and ensures the protocol is self-sustaining while remaining competitive for liquidity providers.

---

## Scenario 2: Proactive Refill (Path B)
Alice has consumed 2 safety stages and her buffer is down to 0.28 ETH. She adds 0.53 ETH of her own funds to her vault.

### When does Alice pay?
*   **The Reclaim is Free**: Moving capital from the Vault to the Buffer (reclaiming surplus) does not trigger a new premium. It is considered a safety maintenance action.
*   **Sentinel Bounty**: The bot that triggers the reclaim charges a small gas-reimbursement bounty (deducted from the capital moved).
*   **Renewal**: Alice only pays again if she wants to **extend the duration** beyond the initial 30 days. If her 30 days are almost up, she pays a "Renewal Premium" calculated on the remaining buffer size.

---

## Scenario 3: The Bull Run & Yield (Path C)
The price of ETH rises to $3,500. Alice's HF hits 1.54.

### 1. Automatic Surplus Protection
As long as the Ghost Buffer is full (0.81 ETH), the system does not pull more capital. Alice's surplus equity sits in her vault.

### 2. Withdrawal Cost
When Alice manually withdraws her 1.35 ETH "Idle Equity":
*   **Cost**: Gas fee for the `withdraw` transaction.
*   **Result**: Alice secures her profits. The protocol does not charge a "Withdrawal Fee" for surplus equity.

---

## Scenario 4: The Emergency Backstop (Path A)
Alice's buffer is empty, and the market crashes. A **Flash Swap** is triggered.

### The True Cost of Negligence
Unlike a standard 13% liquidation penalty, Alice pays:
1.  **DEX Slippage**: The cost of selling ETH for DAI in a volatile market.
2.  **Sentinel Reward**: A "Rescue Bounty" (e.g., 0.1 ETH) to incentivize bots to run the complex flash-swap logic.
3.  **Buffer Refill**: Alice pays her own collateral to refill the buffer back to 0.81 ETH.

| Metric | GBFR Backstop Cost | Standard Liquidation |
| :--- | :--- | :--- |
| **Penalty** | ~2-3% (Slippage + Bounty) | 13% (Fixed) |
| **Outcome** | Loan Preserved | Loan Terminated |

---

## Summary: Alice's Payment Lifecycle
1.  **T=0**: Pays **0.202 ETH** upfront for 30 days of safety.
2.  **T=15 (Recovers)**: Safety stages consumed are refilled via manual deposit (Free rebalance).
3.  **T=30**: If she wants to stay safe, she pays a **Renewal Fee** to keep the safety window open for another 30 days.
