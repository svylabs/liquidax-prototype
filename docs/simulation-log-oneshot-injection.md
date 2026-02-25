# Simulation Log: One-Shot Injection Mechanism (WETH)

This log documents the **literal terminal outputs** for the verification of the **One-Shot** strategy with the **CollateralInjection** mechanism using **WETH**, funded via the automated **gbufr fund** command.

## 1. Setup Actors and Pool

### Actors and WETH Setup
```bash
npx hardhat gbufr init --basefee 0.01 --rate 0.0000001 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name alice --role borrower --funding 100 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name bob --role bot --funding 100 --scenario scenarios/simulation-docs.json --network localnet
# (WETH wrapping for actors omitted for brevity)
```

### Bob deploys 'WethPool' (WETH)
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool deploy --name WethPool --actor bob --asset WETH --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name WethPool --amount 10 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

## 2. One-Shot Protection Activation

### Alice opens loan 'loan_C' (10 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_C --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
```

### Setup One-Shot Injection
```bash
npx hardhat gbufr setup --name gbufr_C --loan loan_C --mechanism CollateralInjection --strategy OneShot --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_C --gbufr gbufr_C --actor alice --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower alice (CDP: 32064)...
[INFO] Calculated protocol fee from governance: 0.2692 ETH
[SUCCESS] GhostBuffer 'gbufr_C' setup at: 0x2b73D2725101E03860A64dfD2Df27d031aBE4076 with Protocol Fee: 0.2692 ETH

[INFO] Transferring Vault 32064 (Loan: loan_C) to ProtectionContract 0x2b73D2725101E03860A64dfD2Df27d031aBE4076...
[INFO] DEBUG: give(0x5ef30b9986345249bc32d8928b7ee64de9435e39, 32064, 0x2b73D2725101E03860A64dfD2Df27d031aBE4076)
[SUCCESS] Vault 32064 (Loan: loan_C) protected! Ownership transferred to 0x2b73D2725101E03860A64dfD2Df27d031aBE4076 (Gbufr: gbufr_C)
```

### Fund Buffer (3 Drops via gbufr fund)
```bash
npx hardhat gbufr fund --loan loan_C --pool WethPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_C' (Debt: 10000 DAI) and pool 'WethPool' at 0x6d3ab8d8D2728cC4D2F82ad58D4b6276992A96f1
[INFO] [Quote] Calculating survival buffer for 3 drops using CollateralInjection mechanism...
[INFO] [Quote] Required Buffer: 0.836419753086419752 WETH
[INFO] [Quote] Estimated Premium: 0.010312024353120243 WETH
[INFO] Buying protection for loan 'loan_C' from Pool 0x6d3ab8d8D2728cC4D2F82ad58D4b6276992A96f1...
[INFO] Approving 0.010312024353120243 WETH for premium...
[SUCCESS] Protection funded for loan 'loan_C' via GhostBuffer 0x2b73D2725101E03860A64dfD2Df27d031aBE4076!
```

## 3. Results Verification

### Introspect (Immediate Collateral Increase)
```bash
npx hardhat gbufr introspect --loan loan_C --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_C (CDP: 32064) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x2b73D2725101E03860A64dfD2Df27d031aBE4076
[INFO] Buffer: 0.00 WETH  <-- Zero because injected immediately (One-Shot)
[INFO] Collateral: 10.8364 ETH <-- Increased from 10.00 by calculated buffer
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 1.8683
[INFO] Liquidation Price: ~$1338.08
```
