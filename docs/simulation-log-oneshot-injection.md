# Simulation Log: Model C (One-Shot x Collateral Injection)

This log captures the verbatim terminal output for Model C, demonstrating the **One-Shot** strategy using the **Collateral Injection** mechanism with the new `--targethf` parameter.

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
npx hardhat actor wrap --actor bob --amount 15 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool deploy --name WethPool --actor bob --asset WETH --scenario scenarios/simulation-docs.json --network localnet
npx hardhat pool stake --name WethPool --amount 10 --actor bob --scenario scenarios/simulation-docs.json --network localnet
```

### Borrower Vault and Protection Setup
```bash
npx hardhat loan open --name loan_C --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr setup --name gbufr_C --loan loan_C --mechanism CollateralInjection --strategy OneShot --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_C --gbufr gbufr_C --actor alice --scenario scenarios/simulation-docs.json --network localnet
```

### Funding with Target Health Factor (Target: 2.0)
```bash
npx hardhat actor wrap --actor alice --amount 5 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr fund --loan loan_C --pool WethPool --targethf 2.0 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Calculating buffer needed to reach 2.0 HF...
[INFO] [Quote] Required for HF 2.0: 1.6 WETH
[INFO] [Quote] Required Buffer: 1.6 WETH
[INFO] [Quote] Estimated Premium: 0.019726027397260273 WETH
[INFO] Buying protection for loan 'loan_C' from Pool 0x8A1913E57cD34d51fA3c0915A3e6584C830e4921...
[INFO] Approving 0.019726027397260273 WETH for premium...
[SUCCESS] Protection funded for loan 'loan_C' via GhostBuffer 0xEBE310c7F034270711cDB4A03f01536dB2A30A4d!
```

## Immediate Execution (One-Shot)

### Final Loan State Introspection
```bash
npx hardhat gbufr introspect --loan loan_C --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_C (CDP: 32076) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xEBE310c7F034270711cDB4A03f01536dB2A30A4d
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 11.6000 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 2.0000
[INFO] Liquidation Price: ~$1250.00
```
