# Simulation Log: Model B (Dynamic Band x Repay Debt)

This log captures the verbatim terminal output for Model B, demonstrating the **Dynamic Band** strategy using the **Repay Debt** mechanism.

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
npx hardhat loan open --name loan_B --actor alice --eth 10 --dai 10000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr setup --name gbufr_B --loan loan_B --mechanism RepayDebt --strategy DynamicBand --duration 2592000 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr link --loan loan_B --gbufr gbufr_B --actor alice --scenario scenarios/simulation-docs.json --network localnet
```

### Funding the Protection (3 Drops)
```bash
npx hardhat gbufr fund --loan loan_B --pool DaiPool --drops 3 --duration 30 --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 1248.458946330237527738 DAI
[INFO] [Quote] Estimated Premium: 15.391959612290599657 DAI
[INFO] Buying protection for loan 'loan_B' from Pool 0xFD188dF7b3846a35bAe5dbA6FF5849431c816518...
[INFO] Approving 15.391959612290599657 DAI for premium...
[SUCCESS] Protection funded for loan 'loan_B' via GhostBuffer 0xA82560aeaC1d6c8ae04b40b414bF3aA2924836f2!
```

## Market Stress and Mitigation

### Price Crash and Automated Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/simulation-docs.json --network localnet
npx hardhat gbufr execute --loan loan_B --actor bob --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for loan 'loan_B'...
[INFO] Initializing wallet for bob...
[INFO] Wallet for bob is 0x9269CE8cad488CC5D8e3A3616F05e1410a5575f8
[INFO] Attaching protection at 0xA82560aeaC1d6c8ae04b40b414bF3aA2924836f2...
[INFO] Buffer status: 0.0 / 1248.458946330237527738 DAI used
[INFO] Calling protect()...
[INFO] Tx hash: 0x85741faaab7b3e147c5a263a2ef937a815bb0a2f35aa33e934ce636c54890a54
[INFO] >>> INJECTED: 1248.458946330237527738 DAI into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.182057825332262493
[INFO] Amount injected: 1248.458946330237527738 DAI
[SUCCESS] Protection routine completed for loan 'loan_B'!
```

### Final Loan State Introspection
```bash
npx hardhat gbufr introspect --loan loan_B --scenario scenarios/simulation-docs.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: loan_B (CDP: 32074) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xA82560aeaC1d6c8ae04b40b414bF3aA2924836f2
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 8751.54 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1500.00
[INFO] Health Factor: 1.1821
[INFO] Liquidation Price: ~$1268.97
```
