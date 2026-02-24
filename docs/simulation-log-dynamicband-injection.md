# Simulation Log: Dynamic Band Strategy (Scenario D)

This log documents the **literal terminal outputs** for the verification of the **Dynamic Band** strategy with the **CollateralInjection** mechanism using **WETH**, funded via the automated **gbufr fund** command.

## 1. Setup Actors and Pool

### Actors and WETH Setup
```bash
npx hardhat actor create --name alice_d --funding 100 --role borrower --scenario scenarios/final-d.json --network localnet
npx hardhat actor create --name bob_d --funding 100 --role bot --scenario scenarios/final-d.json --network localnet
npx hardhat actor wrap --actor alice_d --amount 50 --scenario scenarios/final-d.json --network localnet
npx hardhat actor wrap --actor bob_d --amount 50 --scenario scenarios/final-d.json --network localnet
```

### Bob deploys 'pool_d' (WETH)
```bash
npx hardhat oracle update --price 3137 --scenario scenarios/final-d.json --network localnet
npx hardhat pool deploy --name pool_d --actor bob_d --asset WETH --scenario scenarios/final-d.json --network localnet
npx hardhat pool stake --name pool_d --amount 40 --actor bob_d --scenario scenarios/final-d.json --network localnet
```

## 2. Dynamic Band Protection Activation

### Alice opens loan 'loan_d' (25 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_d --actor alice_d --eth 25 --dai 10000 --scenario scenarios/final-d.json --network localnet
```

### Setup Dynamic Band Protection
```bash
npx hardhat gbufr setup --name gbufr_d --loan loan_d --mechanism CollateralInjection --strategy DynamicBand --scenario scenarios/final-d.json --network localnet
npx hardhat gbufr link --loan loan_d --gbufr gbufr_d --actor alice_d --scenario scenarios/final-d.json --network localnet
```

### Fund Buffer (3 Drops via gbufr fund)
```bash
npx hardhat gbufr fund --loan loan_d --pool pool_d --drops 3 --duration 30 --scenario scenarios/final-d.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_d' (Debt: 10000 DAI) and pool 'pool_d' at 0x195130C460E20377CD76A5B76344bb188b5aD510
[INFO] [Quote] Calculating survival buffer for 3 drops using CollateralInjection mechanism...
[INFO] [Quote] Required Buffer: 0.666576150052932541 WETH
[INFO] [Quote] Estimated Premium: 0.008218062123940264 WETH
[INFO] Buying protection for loan 'loan_d' from Pool 0x195130C460E20377CD76A5B76344bb188b5aD510...
[SUCCESS] Protection funded for loan 'loan_d' via GhostBuffer 0x4Eb3ED3eC8fdeBa3d8b4dFe16654A2b877836Ce2!
```

## 3. Market Stress and Band Rescue

### Initial Introspect (WETH in Buffer)
```bash
npx hardhat gbufr introspect --loan loan_d --scenario scenarios/final-d.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_d (CDP: 32040) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Buffer: 0.67 WETH
[INFO] Collateral: 25.0000 ETH
[INFO] Health Factor: 5.4086
```

### Price Crash and Automated Rescue
```bash
npx hardhat oracle update --price 600 --scenario scenarios/final-d.json --network localnet
npx hardhat gbufr execute --loan loan_d --actor bob_d --scenario scenarios/final-d.json --network localnet
```
**Output:**
```text
[INFO] Bot bob_d triggers protection for loan 'loan_d'...
[INFO] Attaching protection at 0x4Eb3ED3eC8fdeBa3d8b4dFe16654A2b877836Ce2...
[INFO] Buffer status: 0.0 / 0.666576150052932541 WETH used
[INFO] Calling protect()...
[INFO] >>> INJECTED: 0.666576150052932541 WETH into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.062065220002190312
[SUCCESS] Protection routine completed for loan 'loan_d'!
```

### Final Introspect (Collateral Increased)
```bash
npx hardhat gbufr introspect --loan loan_d --scenario scenarios/final-d.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_d (CDP: 32040) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x4Eb3ED3eC8fdeBa3d8b4dFe16654A2b877836Ce2
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 25.6666 ETH <-- Collateral increased via injection to stabilize vault
[INFO] Price (ETH/DAI): $600.00
[INFO] Health Factor: 1.0621
```
