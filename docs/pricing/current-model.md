# Current Pricing Model: GBFR Protocol

This document outlines the existing pricing mechanism and cost points within the GBFR protocol as of the prototype phase.

## 1. Pool-Based Pricing (Instant Liquidity)

When a borrower buys "Instant Liquidity" from an `UnderwriterPool` or `InstantUnderwriterPool`, the premium is calculated using a linear formula based on fixed parameters set by the pool manager.

### The Pricing Formula
**`Premium = BaseFee + (Duration × DurationRate) + (CollateralAmount × CollateralRate)`**

| Component | Description | Unit / Example |
| :--- | :--- | :--- |
| **BaseFee** | Flat fee for initializing any protection contract. | Fixed ETH amount (e.g., 0.1 ETH) |
| **DurationRate** | Cost of capital over time. | ETH per second |
| **CollateralRate** | Cost relative to the amount of protection provided. | Basis points (e.g., 100 bps = 1%) |

---

## 2. Cost Points & Responsibilities

Costs are categorized into three phases: Setup, Maintenance, and Execution.

### A. Lifecycle Cost Table

| Stage | Action | Payer | Type |
| :--- | :--- | :--- | :--- |
| **Setup** | Contract Deployment | Borrower | Gas |
| **Funding** | Buying Protection | Borrower | Premium (ETH/Tokens) |
| **Maintenance** | Buffer Monitoring | Sentinel | None (Off-chain monitoring) |
| **Execution** | Liquidation Rescue | Sentinel | Gas |

### B. Detailed Descriptions

#### 1. Setup Costs (Gas)
The borrower must deploy a dedicated `ProtectionContract` (Peglock) that is specific to their loan. This involves a one-time Ethereum gas fee.

#### 2. Funding Costs (Premium)
The primary cost for the borrower is the **Premium**. This is paid upfront to the `UnderwriterPool`.
- **Manual Model**: Borrower offers a premium; underwriters choose to fill it.
- **Instant Model**: Pool calculates price; borrower pays and gets immediate funding.

#### 3. Execution Costs (Gas)
When a loan's Health Factor drops below the `targetHF`, a **Sentinel** (bot) detects the opportunity and calls the `protect()` function.
- The Sentinel pays the gas for this transaction.
- Currently, there is no on-chain "Execution Fee" or "Bounty" paid to the Sentinel; they are incentivized implicitly (often run by the underwriters to protect their own principal).

---

## 3. Capital Efficiency & Outcomes

- **Success (Rescue)**: The buffer ETH is injected into the vault. The borrower remains safe. The premium stays with the underwriters as profit.
- **Fail-to-Fill (Fill-or-Kill)**: If the manual buffer doesn't reach the `minimumBuffer` by the `deadline`, the borrower is refunded their premium.
- **Expiry (No Rescue)**: If the protection period ends without a rescue, the underwriters withdraw their collateral plus the earned premium.
