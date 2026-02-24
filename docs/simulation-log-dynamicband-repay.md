# Simulation Log: Dynamic Band Repay Mechanism (DAI)

This log documents the **literal terminal outputs** for the verification of the **Dynamic Band** strategy with the **RepayDebt** mechanism.

## 1. Setup Actors

### alice_b (Borrower) and bob_b (Underwriter)
```bash
npx hardhat actor create --name alice_b --funding 100 --role borrower --scenario scenarios/final-b.json --network localnet
npx hardhat actor create --name bob_b --funding 100 --role bot --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Creating actor alice_b with role borrower in scenario scenarios/final-b.json...
[INFO] Funding alice_b at 0x1E081A6c0603C1Cf1bAe66761C9Ab602f0f4faBB with 100 ETH...
[SUCCESS] Actor alice_b created and funded!

[INFO] Creating actor bob_b with role bot in scenario scenarios/final-b.json...
[INFO] Funding bob_b at 0xB092E8113B2a06A8424Da1316D9c0d9f59F31E89 with 100 ETH...
[SUCCESS] Actor bob_b created and funded!
```

### Initial Price: $2500
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $2499.99...
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## 2. Underwriter Funding (Bob gets DAI)

### Bob opens loan 'bobLoan_b' to get 20,000 DAI
```bash
npx hardhat loan open --name bobLoan_b --actor bob_b --eth 50 --dai 20000 --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0xB092E8113B2a06A8424Da1316D9c0d9f59F31E89 (bob_b)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xBe56Cf230457eCf50972a279D975E444767bbaaB
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'bobLoan_b' depositing 50 ETH and borrowing 20000 DAI...
[INFO] Transaction sent: 0xd65399580b0676757f502476579698d28ed83451ac870cc54609dbcd2c
[INFO] Captured CDP ID: 32024
[SUCCESS] New DAI Balance: 20000.0 DAI
```

## 3. Pool and Gbufr Setup

### Bob deploys 'pool_b' and stakes 10,000 DAI
```bash
npx hardhat pool deploy --name pool_b --actor bob_b --asset DAI --scenario scenarios/final-b.json --network localnet
npx hardhat pool stake --name pool_b --amount 10000 --actor bob_b --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'pool_b' with manager bob_b for asset DAI...
[SUCCESS] InstantUnderwriterPool 'pool_b' deployed at: 0xBEBF24f11B43B8C1006eeaA28b4c553Cde89258C

[INFO] bob_b staking 10000 DAI in pool 'pool_b'...
[SUCCESS] Successfully staked 10000 DAI in pool 'pool_b'
```

### Alice opens loan 'loan_b' (25 ETH / 15,000 DAI)
```bash
npx hardhat loan open --name loan_b --actor alice_b --eth 25 --dai 15000 --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x1E081A6c0603C1Cf1bAe66761C9Ab602f0f4faBB (alice_b)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xBaD944B72e3c63A3097d72d8dFc66F36528b4075
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'loan_b' depositing 25 ETH and borrowing 15000 DAI...
[INFO] Transaction sent: 0x307d222f33d8b8cf4af4c22d6828fd6143d9b201c4d2076b748a671eccc82d24
[INFO] Captured CDP ID: 32025
[SUCCESS] New DAI Balance: 15000.0 DAI
```

### Setup Dynamic Band Protection (RepayDebt)
```bash
npx hardhat gbufr setup --name gbufr_b --loan loan_b --mechanism RepayDebt --strategy DynamicBand --scenario scenarios/final-b.json --network localnet
npx hardhat gbufr link --loan loan_b --gbufr gbufr_b --actor alice_b --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower alice_b (CDP: 32025)...
[SUCCESS] GhostBuffer 'gbufr_b' setup at: 0xe4C19783231316a3a25eE17c730b9AB7890Aee65 with Protocol Fee: 0.01 ETH

[INFO] Transferring Vault 32025 (Loan: loan_b) to ProtectionContract 0xe4C19783231316a3a25eE17c730b9AB7890Aee65...
[SUCCESS] Vault 32025 (Loan: loan_b) protected! Ownership transferred to 0xe4C19783231316a3a25eE17c730b9AB7890Aee65 (Gbufr: gbufr_b)
```

### Alice quotes and funds protection (3 drops survival)
```bash
npx hardhat gbufr quote --loan loan_b --pool pool_b --drops 3 --duration 30 --scenario scenarios/final-b.json --network localnet
npx hardhat gbufr fund --loan loan_b --pool pool_b --drops 3 --duration 30 --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_b' (Debt: 15000 DAI) and pool 'pool_b' at 0xBEBF24f11B43B8C1006eeaA28b4c553Cde89258C
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 1872.688419495356291607 DAI
[INFO] [Quote] Estimated Premium: 23.087939418435899485 DAI

[INFO] Buying protection for loan 'loan_b' from Pool 0xBEBF24f11B43B8C1006eeaA28b4c553Cde89258C...
[INFO] Approving 23.087939418435899485 DAI for premium...
[SUCCESS] Protection funded for loan 'loan_b' via GhostBuffer 0xe4C19783231316a3a25eE17c730b9AB7890Aee65!
```

## 4. Market Stress and Rescue

### Introspect (Funds in Buffer)
```bash
npx hardhat gbufr introspect --loan loan_b --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_b (CDP: 32025) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xe4C19783231316a3a25eE17c730b9AB7890Aee65
[INFO] Buffer: 1872.69 DAI
[INFO] Collateral: 25.0000 ETH
[INFO] Debt (approx): 15000.00 DAI
[INFO] Health Factor: 2.8736
```

### Crash Price to $800 and Execute Rescue
```bash
npx hardhat oracle update --price 800 --scenario scenarios/final-b.json --network localnet
npx hardhat gbufr execute --loan loan_b --actor bob_b --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Updating price to: 800.00 (Manual)
[SUCCESS] Oracle price updated successfully!

[INFO] Bot bob_b triggers protection for loan 'loan_b'...
[INFO] Calling protect()...
[INFO] Tx hash: 0xa77fef48f7fcd5c40aa3f44011c7a8c0821556d0789bef1099c08b25901d7b3b
[INFO] >>> INJECTED: 1872.688419495356291607 DAI into Vault
[SUCCESS] Rescued: 0.919540229885057471 -> 1.050718066962011105
[SUCCESS] Protection routine completed for loan 'loan_b'!
```

### Post-Rescue Results
```bash
npx hardhat gbufr introspect --loan loan_b --scenario scenarios/final-b.json --network localnet
```
**Output:**
```text
[INFO] Buffer: 0.00 DAI
[INFO] Debt (approx): 13127.31 DAI
[INFO] Health Factor: 1.0507
```
