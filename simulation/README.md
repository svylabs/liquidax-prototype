# GBFR Loan Lifecycle Simulation

This directory contains a TypeScript-based simulation of the **Guardian Buffer Flash Reserve (GBFR)** protocol. It models the interactions between borrowers, underwriters, and automated trigger mechanisms like price oracles and liquidity pools.

## Overview

The simulation demonstrates the core value proposition of GBFR: **Just-in-Time Liquidation Protection**. It covers the complete loan lifecycle from configuration and funding to activation, trigger events, and settlement.

### Actors
- **Borrower**: Acquires protection for their vault.
- **Underwriter**: Provides capital to protection buffers in exchange for premiums.
- **Oracle**: Simulates market price updates that can trigger capital injection.
- **Liquidity Pool**: An automated underwriter that provides instant protection for a fee.

## Getting Started

### Prerequisites
- Node.js (v18+)
- `ts-node` installed globally or via `npx`
- Project dependencies installed (`npm install`)

### Running the Simulation
Execute the following command from the project root:

```bash
npx ts-node simulation/simulate-lifecycle.ts
```

## Scenarios Explained

The simulation runs through several distinct scenarios:

1.  **Scenario A: Happy Path**: A bespoke buffer is funded by multiple underwriters and expires safely without a liquidation event. Costs and rewards are distributed pro-rata.
2.  **Scenario C: Liquidation Path**: Market conditions deteriorate so severely that even with protection, the vault is liquidated. Underwriters lose their principal but retain earned premiums.
3.  **Scenario B2: Expiry Resolution**: At expiry, the vault HF is low and the borrower fails to restore it. A foreclosure waterfall is triggered to recover underwriter capital.
4.  **Funding Branch: Instant**: Demonstrates acquisition of protection from a pre-funded pool, allowing for immediate activation.
5.  **Funding Branch: Fill-or-Kill Timeout**: Shows the "Kill" condition where a bespoke buffer fails to reach its minimum target within the allowed window. All funds are safely refunded.
6.  **Feature: Oracle Price Trigger**: A dynamic scenario where an Oracle price drop automatically triggers a 5 ETH injection into a vault, restoring its Health Factor from `1.11` to `1.67`.

## Project Structure
- `models/loan-lifecycle.ts`: Core protocol logic, accounting, and state machine.
- `simulate-lifecycle.ts`: The main execution script containing the simulation scenarios.
- `walkthrough.md`: A detailed report of simulation outcomes and economic verification.
