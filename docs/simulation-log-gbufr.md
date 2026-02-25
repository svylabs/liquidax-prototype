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
**Output:**
```text
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0x1F43da05BbEC2D384EB6A541dcfA2BFfceD171AF
[SUCCESS] ProtocolTreasury deployed at: 0xFCb9aB7bBf155F5d76de65a2ae429aB5CCEdeA69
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

### Command: Alice opens 'loan_A' (10 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_A --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
```

### Command: Deploy and Fund WETH Pool
```bash
npx hardhat pool deploy --name WethPool --actor bob --asset WETH --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name WethPool --amount 10 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

## 3. Protection Activation and Purchase

### Command: Setup and Link GhostBuffer
```bash
npx hardhat gbufr setup --name gbufr_A --loan loan_A --mechanism CollateralInjection --strategy DynamicBand --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_A --gbufr gbufr_A --actor alice --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower alice (CDP: 32059)...
[INFO] Calculated protocol fee from governance: 0.2692 ETH
[SUCCESS] GhostBuffer 'gbufr_A' setup at: 0x190FFd839080F214d1646DCC44316162C32a03f8 with Protocol Fee: 0.2692 ETH

[INFO] Transferring Vault 32059 (Loan: loan_A) to ProtectionContract 0x190FFd839080F214d1646DCC44316162C32a03f8...
[SUCCESS] Vault 32059 (Loan: loan_A) protected!
```

### Command: Purchase Protection (Fund Buffer)
```bash
npx hardhat gbufr fund --loan loan_A --pool WethPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Required Buffer: 0.836419753086419752 WETH
[INFO] [Quote] Estimated Premium: 0.010312024353120243 WETH
[INFO] Buying protection for loan 'loan_A' from Pool 0x6d3ab8d8D2728cC4D2F82ad58D4b6276992A96f1...
[SUCCESS] Protection funded for loan 'loan_A' via GhostBuffer 0x190FFd839080F214d1646DCC44316162C32a03f8!
```

## 4. Market Crash and Automated Rescue

### Command: Crash Price and Execute
```bash
npx hardhat oracle update --price 1200 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr execute --loan loan_A --actor bob --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for loan 'loan_A'...
[INFO] Calling protect()...
[INFO] >>> INJECTED: 0.836419753086419752 WETH into Vault
[SUCCESS] Rescued: 0.8275 -> 0.8968
[SUCCESS] Protection routine completed for loan 'loan_A'!
```

## 5. Summary of Verified Models

| Model | Strategy | Mechanism | Status | Log |
| :--- | :--- | :--- | :--- | :--- |
| **A** | Dynamic Band | Collateral Injection | ✅ Verified | [Model A Log](simulation-log-dynamicband-injection.md) |
| **B** | Dynamic Band | Debt Repayment | ✅ Verified | [Model B Log](simulation-log-dynamicband-repay.md) |
| **C** | OneShot | Collateral Injection | ✅ Verified | [Model C Log](simulation-log-oneshot-injection.md) |
| **D** | OneShot | Debt Repayment | ✅ Verified | [Model D Log](simulation-log-oneshot-repay.md) |
