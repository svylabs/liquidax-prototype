# Simulation Log: One-Shot Repay Mechanism (Model D)

This log documents the **literal terminal outputs** for the verification of the **One-Shot** strategy with the **RepayDebt** mechanism using **DAI**, funded via the automated **gbufr fund** command.

## 1. Setup Actors and Pool

### Initialize Protocol
```bash
npx hardhat gbufr init --basefee 0.01 --rate 0.0000001 --scenario scenarios/simulation-docs.json --network localnet
```

### Actors Setup
```bash
npx hardhat actor create --name alice --role borrower --funding 100 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name bob --role bot --funding 100 --scenario scenarios/simulation-docs.json --network localnet
```

### Underwriter Funding (Bob gets DAI for the pool)
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat loan open --name bob_loan --actor bob --eth 20 --dai 20000 --scenario scenarios/simulation-docs.json --network localnet
```

### Bob deploys 'DaiPool' (DAI)
```bash
npx hardhat pool deploy --name DaiPool --actor bob --asset DAI --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name DaiPool --amount 5000 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

## 2. One-Shot Protection Activation

### Alice opens loan 'loan_D' (10 ETH / 10,000 DAI)
```bash
npx hardhat loan open --name loan_D --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
```

### Setup One-Shot Repayment
```bash
npx hardhat gbufr setup --name gbufr_D --loan loan_D --mechanism RepayDebt --strategy OneShot --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_D --gbufr gbufr_D --actor alice --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower alice (CDP: 32066)...
[INFO] Calculated protocol fee from governance: 0.2692 ETH
[SUCCESS] GhostBuffer 'gbufr_D' setup at: 0x44b3532E500Fa10Db045801e143F43182C23A7cF with Protocol Fee: 0.2692 ETH

[INFO] Transferring Vault 32066 (Loan: loan_D) to ProtectionContract 0x44b3532E500Fa10Db045801e143F43182C23A7cF...
[INFO] DEBUG: give(0x5ef30b9986345249bc32d8928b7ee64de9435e39, 32066, 0x44b3532E500Fa10Db045801e143F43182C23A7cF)
[SUCCESS] Vault 32066 (Loan: loan_D) protected! Ownership transferred to 0x44b3532E500Fa10Db045801e143F43182C23A7cF (Gbufr: gbufr_D)
```

### Fund Buffer (3 Drops via gbufr fund)
```bash
npx hardhat gbufr fund --loan loan_D --pool DaiPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using loan 'loan_D' (Debt: 10000 DAI) and pool 'DaiPool' at 0x74C6b2bb42f03Ec2D6E20A56a33582B8E4a96570
[INFO] [Quote] Calculating survival buffer for 3 drops using RepayDebt mechanism...
[INFO] [Quote] Required Buffer: 1248.458946330237527738 DAI
[INFO] [Quote] Estimated Premium: 15.391959612290599657 DAI
[INFO] Buying protection for loan 'loan_D' from Pool 0x74C6b2bb42f03Ec2D6E20A56a33582B8E4a96570...
[INFO] Approving 15.391959612290599657 DAI for premium...
[SUCCESS] Protection funded for loan 'loan_D' via GhostBuffer 0x44b3532E500Fa10Db045801e143F43182C23A7cF!
```

## 3. Results Verification

### Introspect (Immediate Debt Reduction)
```bash
npx hardhat gbufr introspect --loan loan_D --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_D (CDP: 32066) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x44b3532E500Fa10Db045801e143F43182C23A7cF
[INFO] Buffer: 0.00 DAI <-- Zero because repaid immediately (One-Shot)
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 8751.54 DAI <-- Decreased from 10000.00 by calculated buffer
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 1.9701
[INFO] Liquidation Price: ~$1268.97
```
