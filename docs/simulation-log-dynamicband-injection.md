# Simulation Log: Dynamic Band Strategy (Model A)

This log documents the **literal terminal outputs** for the verification of the **Dynamic Band** strategy with the **CollateralInjection** mechanism using **WETH**, funded via the automated **gbufr fund** command.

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

## 2. Dynamic Band Protection Activation

### Alice opens loan 'loan_A' (10 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_A --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
```

### Setup Dynamic Band Protection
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
[INFO] DEBUG: give(0x5ef30b9986345249bc32d8928b7ee64de9435e39, 32059, 0x190FFd839080F214d1646DCC44316162C32a03f8)
[SUCCESS] Vault 32059 (Loan: loan_A) protected! Ownership transferred to 0x190FFd839080F214d1646DCC44316162C32a03f8 (Gbufr: gbufr_A)
```

### Fund Buffer (3 Drops via gbufr fund)
```bash
npx hardhat gbufr fund --loan loan_A --pool WethPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_A' (Debt: 10000 DAI) and pool 'WethPool' at 0xDDF33bE472E87691d8142048F2F8018F5F7eE68d
[INFO] [Quote] Calculating survival buffer for 3 drops using CollateralInjection mechanism...
[INFO] [Quote] Required Buffer: 0.836419753086419752 WETH
[INFO] [Quote] Estimated Premium: 0.010312024353120243 WETH
[INFO] Buying protection for loan 'loan_A' from Pool 0xDDF33bE472E87691d8142048F2F8018F5F7eE68d...
[INFO] Approving 0.010312024353120243 WETH for premium...
[SUCCESS] Protection funded for loan 'loan_A' via GhostBuffer 0x190FFd839080F214d1646DCC44316162C32a03f8!
```

## 3. Market Stress and Band Rescue

### Initial Introspect (WETH in Buffer)
```bash
npx hardhat gbufr introspect --loan loan_A --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_A (CDP: 32059) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x190FFd839080F214d1646DCC44316162C32a03f8
[INFO] Buffer: 0.84 WETH
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 1.7241
[INFO] Liquidation Price: ~$1450.00
```

### Price Crash and Automated Rescue
```bash
npx hardhat oracle update --price 1200 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr execute --loan loan_A --actor bob --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for loan 'loan_A'...
[INFO] Initializing wallet for bob...
[INFO] Wallet for bob is 0xb76091fd4E67c1260731c697FE0A6E9e1BB7FA73
[INFO] Wallet ETH balance: 59.997412132979297064 ETH
[INFO] Attaching protection at 0x190FFd839080F214d1646DCC44316162C32a03f8...
[INFO] Buffer status: 0.0 / 0.836419753086419752 WETH used
[INFO] Calling protect()...
[INFO] Tx hash: 0xdf8adf13b9c1846c0f8d257798e9aca8761f85819e936b72aeca0aad283b8c52
[INFO] >>> INJECTED: 0.836419753086419752 WETH into Vault
[SUCCESS] Rescued: 0.827586206896551724 -> 0.896807151979565772
[INFO] Amount injected: 0.836419753086419752 WETH
[SUCCESS] Protection routine completed for loan 'loan_A'!
```

### Final Introspect (Collateral Increased)
```bash
npx hardhat gbufr introspect --loan loan_A --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_A (CDP: 32059) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x190FFd839080F214d1646DCC44316162C32a03f8
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 10.8364 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1200.00
[INFO] Health Factor: 0.8968
[INFO] Liquidation Price: ~$1338.08
```
