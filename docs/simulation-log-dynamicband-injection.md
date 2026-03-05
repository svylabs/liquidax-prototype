# Simulation Log: Model A (Dynamic Band x Collateral Injection)

This log captures the verbatim terminal output for Model A, demonstrating the **Dynamic Band** strategy using the **Collateral Injection** mechanism.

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
npx hardhat loan open --name loan_A --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr setup --name gbufr_A --loan loan_A --mechanism CollateralInjection --strategy DynamicBand --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_A --gbufr gbufr_A --actor alice --scenario scenarios/simulation-docs.json --network localnet
```

### Funding the Protection (3 Drops)
```bash
npx hardhat actor wrap --actor alice --amount 10 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr fund --loan loan_A --pool WethPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 0.836419753086419752 WETH
[INFO] [Quote] Estimated Premium: 0.010312024353120243 WETH
[INFO] Buying protection for loan 'loan_A' from Pool 0xCB769939CfC075cF743cB2BE64b6653DdbC3f520...
[INFO] Approving 0.010312024353120243 WETH for premium...
[SUCCESS] Protection funded for loan 'loan_A' via GhostBuffer 0x67FF55E8ebF23262981567675bF6C232c1bA580C!
```

## Market Stress and Mitigation

### Price Crash and Automated Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr execute --loan loan_A --actor bob --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for loan 'loan_A'...
[INFO] Initializing wallet for bob...
[INFO] Wallet for bob is 0x7a156aAb30f78f52Edde742Fd774DA9c082E4A43
[INFO] Attaching protection at 0x67FF55E8ebF23262981567675bF6C232c1bA580C...
[INFO] Buffer status: 0.0 / 0.836419753086419752 WETH used
[INFO] Calling protect()...
[INFO] Tx hash: 0x597af7c4935e4b1b87344e392f85931a6455c9a78e34d9f858d8040b821207f5
[INFO] >>> INJECTED: 0.836419753086419752 WETH into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.121008939974457215
[INFO] Amount injected: 0.836419753086419752 WETH
[SUCCESS] Protection routine completed for loan 'loan_A'!
```

### Final Loan State Introspection
```bash
npx hardhat gbufr introspect --loan loan_A --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_A (CDP: 32072) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x67FF55E8ebF23262981567675bF6C232c1bA580C
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 10.8364 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1500.00
[INFO] Health Factor: 1.1210
[INFO] Liquidation Price: ~$1338.08
```
