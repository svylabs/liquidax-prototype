# Simulation Log: Gbufr Protocol (Refactored & Verified)

This log documents the end-to-end verification of the **Gbufr** protection system using the refactored protocol architecture (naming scheme, protocol fees, and automated funding).

## 0. Start the ethereum node
```bash
npm run localnet:prepare
```

## 1. Environment & Actor Setup

### Command: Initialize Protocol
```bash
npx hardhat gbufr init --basefee 0.01 --rate 0.0000001 --scenario scenarios/simulation-docs.json --network localnet
```

### Command: Create Actors
```bash
npx hardhat actor create --name alice --role borrower --funding 100 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name bob --role bot --funding 100 --scenario scenarios/simulation-docs.json --network localnet
```

### Command: Set Initial Price
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/simulation-docs.json --network localnet
```

## 2. Vault and Pool Initialization

### Command: Open Loans
```bash
# Actor opening a vault
npx hardhat loan open --name loan_A --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
# Underwriter providing liquidity
npx hardhat loan open --name bob_loan --actor bob --eth 20 --dai 20000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor wrap --actor bob --amount 15 --scenario scenarios/simulation-docs.json --network localnet
```

### Command: Deploy and Fund Liquidity Pools
```bash
npx hardhat pool deploy --name WethPool --actor bob --asset WETH --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name WethPool --amount 10 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

## 3. Protection Activation and Purchase

### Command: Setup and Link GhostBuffer
```bash
# Setup strategy and mechanism
npx hardhat gbufr setup --name gbufr_A --loan loan_A --mechanism CollateralInjection --strategy DynamicBand --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
# Protect the vault
npx hardhat gbufr link --loan loan_A --gbufr gbufr_A --actor alice --scenario scenarios/simulation-docs.json --network localnet
```

### Command: Purchase Protection (Fund Buffer)
The system supports two funding modes:
1. **Dynamic Band**: Uses `--drops` to survive sequential price decreases.
2. **One-Shot**: Uses `--amount` or `--targethf` for precise immediate injection.

```bash
# Mode 1: Dynamic Band
npx hardhat gbufr fund --loan loan_A --pool WethPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet

# Mode 2: One-Shot (Target HF)
npx hardhat gbufr fund --loan loan_C --pool WethPool --targethf 2.0 --duration 30 --scenario scenarios/simulation-docs.json --network localnet

# Mode 2: One-Shot (Direct Amount)
npx hardhat gbufr fund --loan loan_D --pool DaiPool --amount 1248 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```

## 4. Market Crash and Automated Rescue (Dynamic Band)

### Price Crash and Execution
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr execute --loan loan_A --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

## 5. Summary of Verified Models

| Model | Strategy | Mechanism | Status | Log |
| :--- | :--- | :--- | :--- | :--- |
| **A** | Dynamic Band | Collateral Injection | ✅ Verified | [Model A Log](simulation-log-dynamicband-injection.md) |
| **B** | Dynamic Band | Debt Repayment | ✅ Verified | [Model B Log](simulation-log-dynamicband-repay.md) |
| **C** | OneShot | Collateral Injection | ✅ Verified | [Model C Log](simulation-log-oneshot-injection.md) |
| **D** | OneShot | Debt Repayment | ✅ Verified | [Model D Log](simulation-log-oneshot-repay.md) |
