# Simulation Log: One-Shot Repay Mechanism (DAI)

This log documents the **literal terminal outputs** for the verification of the **One-Shot** strategy with the **RepayDebt** mechanism.

## 1. Setup Actors

### alice_a (Borrower) and bob_a (Underwriter)
```bash
npx hardhat actor create --name alice_a --funding 100 --role borrower --scenario scenarios/final-a.json --network localnet
npx hardhat actor create --name bob_a --funding 100 --role bot --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] Creating actor alice_a with role borrower in scenario scenarios/final-a.json...
[INFO] Funding alice_a at 0xFAdC8873d6Ce9BE99f622a757Ea2105DC7ef5CF4 with 100 ETH...
[SUCCESS] Actor alice_a created and funded!

[INFO] Creating actor bob_a with role bot in scenario scenarios/final-a.json...
[INFO] Funding bob_a at 0x19dD114544418fcdAa2463EC2B68543a4932a109 with 100 ETH...
[SUCCESS] Actor bob_a created and funded!
```

### Initial Price: $2500
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $799.99...
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## 2. Underwriter Funding (Bob gets DAI)

### Bob opens loan 'bobLoan_a' to get 20,000 DAI
```bash
npx hardhat loan open --name bobLoan_a --actor bob_a --eth 50 --dai 20000 --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x8cAe1f4e502844B45731f2A7a89418b7093E0713 (bob_a)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x015802De682E823e0Dc85D505F0628AB0E989afe
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'bobLoan_a' depositing 50 ETH and borrowing 20000 DAI...
[INFO] Transaction sent: 0x0bb9bec0055ca2d4adceb98c2750ba4082c21310e1d8fd71af12331af694a164
[INFO] Captured CDP ID: 32022
[SUCCESS] New DAI Balance: 20000.0 DAI
```

## 3. Pool and Gbufr Setup

### Bob deploys 'pool_a' and stakes 10,000 DAI
```bash
npx hardhat pool deploy --name pool_a --actor bob_a --asset DAI --scenario scenarios/final-a.json --network localnet
npx hardhat pool stake --name pool_a --amount 10000 --actor bob_a --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'pool_a' with manager bob_a for asset DAI...
[SUCCESS] InstantUnderwriterPool 'pool_a' deployed at: 0x35C8D8E39ba72B29BEa63038Bcb8B95C11138ad8

[INFO] bob_a staking 10000 DAI in pool 'pool_a'...
[SUCCESS] Successfully staked 10000 DAI in pool 'pool_a'
```

### Alice opens loan 'loan_a' (25 ETH / 12,000 DAI)
```bash
npx hardhat loan open --name loan_a --actor alice_a --eth 25 --dai 12000 --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x05c668Afc0F91bc0b3a783a94d67004B78784F13 (alice_a)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x2e10D49a551DEa4Db416f503F359984E85D7B70E
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'loan_a' depositing 25 ETH and borrowing 12000 DAI...
[INFO] Transaction sent: 0xf7706044269cda87ee913d5a2bc342343ed9ecd9abf801811d0f5ececde51bef
[INFO] Captured CDP ID: 32023
[SUCCESS] New DAI Balance: 12000.0 DAI
```

### Setup One-Shot Protection (RepayDebt)
```bash
npx hardhat gbufr setup --name gbufr_a --loan loan_a --mechanism RepayDebt --strategy OneShot --scenario scenarios/final-a.json --network localnet
npx hardhat gbufr link --loan loan_a --gbufr gbufr_a --actor alice_a --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower alice_a (CDP: 32023)...
[SUCCESS] GhostBuffer 'gbufr_a' setup at: 0xB72D0382262F29C9D0B1290eF880691810ACC460 with Protocol Fee: 0.01 ETH

[INFO] Transferring Vault 32023 (Loan: loan_a) to ProtectionContract 0xB72D0382262F29C9D0B1290eF880691810ACC460...
[SUCCESS] Vault 32023 (Loan: loan_a) protected! Ownership transferred to 0xB72D0382262F29C9D0B1290eF880691810ACC460 (Gbufr: gbufr_a)
```

## 4. Immediate Injection (One-Shot)

### Alice quotes and funds protection (3 drops survival)
```bash
npx hardhat gbufr quote --loan loan_a --pool pool_a --drops 3 --duration 30 --scenario scenarios/final-a.json --network localnet
npx hardhat gbufr fund --loan loan_a --pool pool_a --drops 3 --duration 30 --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_a' (Debt: 12000 DAI) and pool 'pool_a' at 0x35C8D8E39ba72B29BEa63038Bcb8B95C11138ad8
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 1498.150735596285033285 DAI
[INFO] [Quote] Estimated Premium: 18.470351534748719588 DAI

[INFO] Buying protection for loan 'loan_a' from Pool 0x35C8D8E39ba72B29BEa63038Bcb8B95C11138ad8...
[INFO] Approving 18.470351534748719588 DAI for premium...
[SUCCESS] Protection funded for loan 'loan_a' via GhostBuffer 0xB72D0382262F29C9D0B1290eF880691810ACC460!
```

### Introspect Results (Immediate Debt Reduction)
```bash
npx hardhat gbufr introspect --loan loan_a --scenario scenarios/final-a.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_a (CDP: 32023) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xB72D0382262F29C9D0B1290eF880691810ACC460
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 25.0000 ETH
[INFO] Debt (approx): 10501.85 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 4.1044
[INFO] Liquidation Price: ~$609.11
```
