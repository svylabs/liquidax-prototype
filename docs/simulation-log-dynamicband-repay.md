# Simulation Log: Dynamic Band Strategy (Model B)

This log documents the **literal terminal outputs** for the verification of the **Dynamic Band** strategy with the **RepayDebt** mechanism using **DAI**, funded via the automated **gbufr fund** command.

## 1. Setup Actors and Pool

### Actors Setup
```bash
npx hardhat actor create --name alice --role borrower --funding 100 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name bob --role bot --funding 100 --scenario scenarios/simulation-docs.json --network localnet
```

### Bob deploys 'DaiPool' (DAI)
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool deploy --name DaiPool --actor bob --asset DAI --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name DaiPool --amount 10000 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

## 2. Dynamic Band Protection Activation

### Alice opens loan 'loan_B' (10 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_B --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
```

### Setup Dynamic Band Protection
```bash
npx hardhat gbufr setup --name gbufr_B --loan loan_B --mechanism RepayDebt --strategy DynamicBand --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_B --gbufr gbufr_B --actor alice --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower alice (CDP: 32061)...
[INFO] Calculated protocol fee from governance: 0.2692 ETH
[SUCCESS] GhostBuffer 'gbufr_B' setup at: 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97 with Protocol Fee: 0.2692 ETH

[INFO] Transferring Vault 32061 (Loan: loan_B) to ProtectionContract 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97...
[INFO] DEBUG: give(0x5ef30b9986345249bc32d8928b7ee64de9435e39, 32061, 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97)
[SUCCESS] Vault 32061 (Loan: loan_B) protected! Ownership transferred to 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97 (Gbufr: gbufr_B)
```

### Fund Buffer (3 Drops via gbufr fund)
```bash
npx hardhat gbufr fund --loan loan_B --pool DaiPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_B' (Debt: 10000 DAI) and pool 'DaiPool' at 0x623cEdFa1b6F9661a6F36E03841E1d7168B65E37
[INFO] [Quote] Calculating survival buffer for 3 drops using RepayDebt mechanism...
[INFO] [Quote] Required Buffer: 1248.458946330237527738 DAI
[INFO] [Quote] Estimated Premium: 15.391959612290599657 DAI
[INFO] Buying protection for loan 'loan_B' from Pool 0x623cEdFa1b6F9661a6F36E03841E1d7168B65E37...
[INFO] Approving 15.391959612290599657 DAI for premium...
[SUCCESS] Protection funded for loan 'loan_B' via GhostBuffer 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97!
```

## 3. Market Stress and Band Rescue

### Initial Introspect (DAI in Buffer)
```bash
npx hardhat gbufr introspect --loan loan_B --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_B (CDP: 32061) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97
[INFO] Buffer: 1248.46 DAI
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
npx hardhat gbufr execute --loan loan_B --actor bob --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for loan 'loan_B'...
[INFO] Initializing wallet for bob...
[INFO] Wallet for bob is 0xDD92Dbf4bE3D20317c935971bE80005403164bA7
[INFO] Wallet ETH balance: 79.997456258979650072 ETH
[INFO] Attaching protection at 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97...
[INFO] Buffer status: 0.0 / 1248.458946330237527738 DAI used
[INFO] Calling protect()...
[INFO] Tx hash: 0xdb49bb5df42bd6e33c70998af088c29ac503a9ac158d9efe7249b2e71dd77c80
[INFO] >>> INJECTED: 1248.458946330237527738 DAI into Vault
[SUCCESS] Rescued: 0.827586206896551724 -> 0.945646260265809995
[INFO] Amount injected: 1248.458946330237527738 DAI
[SUCCESS] Protection routine completed for loan 'loan_B'!
```

### Final Introspect (Debt Decreased)
```bash
npx hardhat gbufr introspect --loan loan_B --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_B (CDP: 32061) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xF0B91CF28218fd5E5AC89eCc42E24476dba98e97
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 8751.54 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1200.00
[INFO] Health Factor: 0.9456
[INFO] Liquidation Price: ~$1268.97
```
