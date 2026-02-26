# Liquidax Reproducibility Guide

This guide provides the exact sequence of commands required to reproduce all four Liquidax protection scenarios on a local Hardhat fork. **No background scripts are required; every step is explicitly driven by the CLI.**

## Prerequisites
- A running local fork (Mainnet) on `http://127.0.0.1:8545`.
- Hardhat environment configured for `network localnet`.

---

## Scenario 1: Dynamic Band x Collateral Injection
**Goal**: Stabilize a vault by injecting WETH collateral in increments as the price drops.

### Step 1: Initialize Environment
```bash
# Clean start
rm -f scenarios/scenario-1-refined.json && echo '{"name": "Scenario 1 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-1-refined.json

# Create Actors with 100 ETH funding
npx hardhat actor create --name Alice_S1 --role borrower --funding 100 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat actor create --name Bob_S1 --role underwriter --funding 100 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat actor create --name Bot_S1 --role bot --funding 10 --scenario scenarios/scenario-1-refined.json --network localnet

# Initialize Protocol (Governance & Treasury)
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-1-refined.json --network localnet
```

### Step 2: Protocol Setup
```bash
# Set Initial Price
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-1-refined.json --network localnet

# Underwriter Bob wraps ETH to stake in WETH Pool
npx hardhat actor wrap --actor Bob_S1 --amount 20 --scenario scenarios/scenario-1-refined.json --network localnet

# Deploy and Stake into WETH Pool (Underwriter Bob)
npx hardhat pool deploy --name WethPool_S1 --actor Bob_S1 --asset WETH --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat pool stake --name WethPool_S1 --amount 10 --actor Bob_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```

### Step 3: Vault & Protection Setup
```bash
# Open Loan (Borrower Alice)
npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-refined.json --network localnet

# Setup GhostBuffer Strategy
npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --scenario scenarios/scenario-1-refined.json --network localnet

# Link Vault to Protection
npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```

### Step 4: Protection Lifecycle
```bash
# Alice wraps ETH to pay the protection premium/fee in WETH
npx hardhat actor wrap --actor Alice_S1 --amount 1 --scenario scenarios/scenario-1-refined.json --network localnet

# Alice quotes and funds protection (3 drops survival)
npx hardhat gbufr quote --loan loan_S1 --pool WethPool_S1 --drops 3 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat gbufr fund --loan loan_S1 --pool WethPool_S1 --drops 3 --scenario scenarios/scenario-1-refined.json --network localnet

# Trigger Rescue (Price Crash to $1500)
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-1-refined.json --network localnet

# Execute Rescue (Bot triggers protection)
npx hardhat gbufr execute --loan loan_S1 --actor Bot_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```

### Step 5: Verify Results
```bash
npx hardhat gbufr introspect --loan loan_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```

---

## Scenario 2: Dynamic Band x Repay Debt
**Goal**: Stabilize a vault by repaying DAI debt in increments.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-2-refined.json && echo '{"name": "Scenario 2 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-2-refined.json
npx hardhat actor create --name Alice_S2 --role borrower --funding 100 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat actor create --name Bob_S2 --role underwriter --funding 100 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat actor create --name Bot_S2 --role bot --funding 10 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-2-refined.json --network localnet
```

### Step 2: Protocol Setup
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-2-refined.json --network localnet

# Bootstrapping DAI Liquidity: Underwriter Bob opens a loan to draw DAI for the pool
npx hardhat loan open --name bob_liquidity_S2 --actor Bob_S2 --eth 10 --dai 15000 --scenario scenarios/scenario-2-refined.json --network localnet

# Deploy and Stake into DAI Pool (Underwriter Bob uses his own drawn DAI)
npx hardhat pool deploy --name DaiPool_S2 --actor Bob_S2 --asset DAI --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat pool stake --name DaiPool_S2 --amount 5000 --actor Bob_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```

### Step 3: Vault & Protection Setup
```bash
# Borrower Alice opens her vault
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-refined.json --network localnet

npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```

### Step 4: Protection Lifecycle
```bash
# Alice quotes and funds protection (3 drops survival)
npx hardhat gbufr quote --loan loan_S2 --pool DaiPool_S2 --drops 3 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr fund --loan loan_S2 --pool DaiPool_S2 --drops 3 --scenario scenarios/scenario-2-refined.json --network localnet

# Market Stress
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S2 --actor Bot_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```

### Step 5: Verify Results
```bash
npx hardhat gbufr introspect --loan loan_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```

---

## Scenario 3: One Shot x Collateral Injection
**Goal**: Stabilize a vault by injecting the full required WETH collateral in a single rescue.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-3-refined.json && echo '{"name": "Scenario 3 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-3-refined.json
npx hardhat actor create --name Alice_S3 --role borrower --funding 100 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat actor create --name Bob_S3 --role underwriter --funding 100 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat actor create --name Bot_S3 --role bot --funding 10 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-3-refined.json --network localnet
```

### Step 2: Protocol Setup
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-3-refined.json --network localnet

# Bob wraps ETH for the WETH Pool
npx hardhat actor wrap --actor Bob_S3 --amount 20 --scenario scenarios/scenario-3-refined.json --network localnet

npx hardhat pool deploy --name WethPool_S3 --actor Bob_S3 --asset WETH --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat pool stake --name WethPool_S3 --amount 10 --actor Bob_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```

### Step 3: Vault & Protection Setup
```bash
npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```

### Step 4: Protection Lifecycle
```bash
# Alice wraps ETH for premium payment
npx hardhat actor wrap --actor Alice_S3 --amount 1 --scenario scenarios/scenario-3-refined.json --network localnet

npx hardhat gbufr quote --loan loan_S3 --pool WethPool_S3 --amount 1.0 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr fund --loan loan_S3 --pool WethPool_S3 --amount 1.0 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S3 --actor Bot_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```

### Step 5: Verify Results
```bash
npx hardhat gbufr introspect --loan loan_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```

---

## Scenario 4: One Shot x Repay Debt
**Goal**: Stabilize a vault by repaying the full required DAI debt in a single rescue.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-4-refined.json && echo '{"name": "Scenario 4 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-4-refined.json
npx hardhat actor create --name Alice_S4 --role borrower --funding 100 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat actor create --name Bob_S4 --role underwriter --funding 100 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat actor create --name Bot_S4 --role bot --funding 10 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-4-refined.json --network localnet
```

### Step 2: Protocol Setup
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-4-refined.json --network localnet

# Bootstrapping DAI Liquidity: Underwriter Bob opens a loan to draw DAI for the pool
npx hardhat loan open --name bob_liquidity_S4 --actor Bob_S4 --eth 10 --dai 15000 --scenario scenarios/scenario-4-refined.json --network localnet

# Deploy and Stake into DAI Pool (Underwriter Bob)
npx hardhat pool deploy --name DaiPool_S4 --actor Bob_S4 --asset DAI --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat pool stake --name DaiPool_S4 --amount 5000 --actor Bob_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```

### Step 3: Vault & Protection Setup
```bash
npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```

### Step 4: Protection Lifecycle
```bash
npx hardhat gbufr quote --loan loan_S4 --pool DaiPool_S4 --amount 2500 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr fund --loan loan_S4 --pool DaiPool_S4 --amount 2500 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S4 --actor Bot_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```

### Step 5: Verify Results
```bash
npx hardhat gbufr introspect --loan loan_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```

---

## 🛠 Technical Notes

### 1. Self-Sustained DAI Sourcing
In this simulation, no "ghost DAI" is minted or sent by whales. All DAI (for both borrowers and underwriters) is obtained by interacting with the MakerDAO system through the `loan open` command.

### 2. Manual ETH Wrapping
Actors convert their standard ETH into Wrapped ETH (WETH) using the `actor wrap` command. This is required for interactions with WETH pools and paying premiums in WETH-based GhostBuffers.

### 3. Cleaning Up
```bash
rm scenarios/scenario-*-refined.json
```
