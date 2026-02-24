# Simulation Log: One-Shot Injection Mechanism (WETH)

This log documents the **literal terminal outputs** for the verification of the **One-Shot** strategy with the **CollateralInjection** mechanism using **WETH**, funded via the automated **gbufr fund** command.

## 1. Setup Actors and Pool

### Alice and Bob setup
```bash
npx hardhat actor create --name alice_c --funding 100 --role borrower --scenario scenarios/final-c.json --network localnet
npx hardhat actor create --name bob_c --funding 100 --role bot --scenario scenarios/final-c.json --network localnet
npx hardhat actor wrap --actor alice_c --amount 50 --scenario scenarios/final-c.json --network localnet
npx hardhat actor wrap --actor bob_c --amount 50 --scenario scenarios/final-c.json --network localnet
```

### Bob deploys 'pool_c' (WETH)
```bash
npx hardhat oracle update --price 3137 --scenario scenarios/final-c.json --network localnet
npx hardhat pool deploy --name pool_c --actor bob_c --asset WETH --scenario scenarios/final-c.json --network localnet
npx hardhat pool stake --name pool_c --amount 40 --actor bob_c --scenario scenarios/final-c.json --network localnet
```

## 2. One-Shot Protection Activation

### Alice opens loan 'loan_c' (25 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_c --actor alice_c --eth 25 --dai 10000 --scenario scenarios/final-c.json --network localnet
```

### Setup One-Shot Injection
```bash
npx hardhat gbufr setup --name gbufr_c --loan loan_c --mechanism CollateralInjection --strategy OneShot --scenario scenarios/final-c.json --network localnet
npx hardhat gbufr link --loan loan_c --gbufr gbufr_c --actor alice_c --scenario scenarios/final-c.json --network localnet
```

### Fund Buffer (3 Drops via gbufr fund)
```bash
npx hardhat gbufr fund --loan loan_c --pool pool_c --drops 3 --duration 30 --scenario scenarios/final-c.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_c' (Debt: 10000 DAI) and pool 'pool_c' at 0xDE5CAcC1f8e9cA45f5eCB805C87ED2dfE5f1bA1e
[INFO] [Quote] Calculating survival buffer for 3 drops using CollateralInjection mechanism...
[INFO] [Quote] Required Buffer: 0.666576150052932541 WETH
[INFO] [Quote] Estimated Premium: 0.008218062123940264 WETH
[INFO] Buying protection for loan 'loan_c' from Pool 0xDE5CAcC1f8e9cA45f5eCB805C87ED2dfE5f1bA1e...
[INFO] Approving 0.008218062123940264 WETH for premium...
[SUCCESS] Protection funded for loan 'loan_c' via GhostBuffer 0x312FE7eE216A8184839e281e53342C07eF1fFA60!
```

## 3. Results Verification

### Introspect (Immediate Collateral Increase)
```bash
npx hardhat gbufr introspect --loan loan_c --scenario scenarios/final-c.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_c (CDP: 32039) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x312FE7eE216A8184839e281e53342C07eF1fFA60
[INFO] Buffer: 0.00 WETH  <-- Zero because injected immediately (One-Shot)
[INFO] Collateral: 25.6666 ETH <-- Increased from 25.0 by calculated buffer
[INFO] Debt (approx): 10000.00 DAI
[INFO] Health Factor: 5.5528
```
