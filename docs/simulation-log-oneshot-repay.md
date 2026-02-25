# Simulation Log: Model D (One-Shot x Repay Debt)

This log captures the verbatim terminal output for Model D, demonstrating the **One-Shot** strategy using the **Repay Debt** mechanism with the new `--amount` parameter.

## Scenario Setup

### Initialization and Actor Creation
```bash
rm scenarios/simulation-docs.json
echo '{"name": "Documentation Verification", "actors": [], "system": {}, "parameters": {}}' > scenarios/simulation-docs.json
npx hardhat gbufr init --basefee 0.01 --rate 0.0000001 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name alice --role borrower --funding 100 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat actor create --name bob --role bot --funding 100 --scenario scenarios/simulation-docs.json --network localnet
```

### Initial Market State
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/simulation-docs.json --network localnet
```

### Underwriter Liquidity Provision
```bash
npx hardhat loan open --name bob_loan --actor bob --eth 20 --dai 20000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool deploy --name DaiPool --actor bob --asset DAI --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name DaiPool --amount 10000 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

### Borrower Vault and Protection Setup
```bash
npx hardhat loan open --name loan_D --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr setup --name gbufr_D --loan loan_D --mechanism RepayDebt --strategy OneShot --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_D --gbufr gbufr_D --actor alice --scenario scenarios/simulation-docs.json --network localnet
```

### Funding with Fixed Amount (1248 DAI)
```bash
npx hardhat gbufr fund --loan loan_D --pool DaiPool --amount 1248 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using manual buffer amount: 1248 DAI
[INFO] [Quote] Required Buffer: 1248.0 DAI
[INFO] [Quote] Estimated Premium: 15.386301369863013698 DAI
[INFO] Buying protection for loan 'loan_D' from Pool 0xc3f8911667ed0a19Ac414f1d73855e6030d6f116...
[INFO] Approving 15.386301369863013698 DAI for premium...
[SUCCESS] Protection funded for loan 'loan_D' via GhostBuffer 0xd86D69edc57550bFDAf672f7BCC5aD2DFCFa4eDf!
```

## Immediate Execution (One-Shot)

### Final Loan State Introspection
```bash
npx hardhat gbufr introspect --loan loan_D --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_D (CDP: 32079) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xd86D69edc57550bFDAf672f7BCC5aD2DFCFa4eDf
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 8752.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 1.9700
[INFO] Liquidation Price: ~$1269.04
```
