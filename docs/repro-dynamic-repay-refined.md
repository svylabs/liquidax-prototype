# Simulation Log: Dynamic Band x Repay Debt (Scenario 2)

This document provides a step-by-step reproducibility log for Scenario 2 of the Liquidax protocol, using the Dynamic Band strategy with Repay Debt mechanism.

## Phase 1: Environment Setup

### 1. Initialize Scenario and Create Actors
```bash
rm -f scenarios/scenario-2-refined.json && echo '{"name": "Scenario 2 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-2-refined.json
npx hardhat actor create --name Alice_S2 --role borrower --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat actor create --name Bob_S2 --role underwriter --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat actor create --name Bot_S2 --role bot --scenario scenarios/scenario-2-refined.json --network localnet
```

### 2. Initialize Protocol and Fund Actors
```bash
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-2-refined.json --network localnet
SCENARIO_PATH=scenarios/scenario-2-refined.json npx hardhat run scripts/fund-verification-actors.ts --network localnet
```
**Verbatim Output:**
```
Whale 0x5d3a536e4d6dbd6114cc1ead35777bab948e3643 has 1380907.59 DAI
Transferring 50,000 DAI to Alice_S2...
Transferring 50,000 DAI to Bob_S2...
Transferring 50,000 DAI to Bot_S2...
Wrapping 50 WETH for Alice_S2...
Wrapping 50 WETH for Bob_S2...
Wrapping 50 WETH for Bot_S2...
All actors funded in scenarios/scenario-2-refined.json
```

## Phase 2: Protocol Setup

### 3. Oracle Initialization and Pool Deployment (DAI Pool)
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat pool deploy --name DaiPool_S2 --actor Bob_S2 --asset DAI --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat pool stake --name DaiPool_S2 --amount 5000 --actor Bob_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Verbatim Output:**
```
[SUCCESS] InstantUnderwriterPool 'DaiPool_S2' deployed at: 0x66B0DDe6616428B0f9A6aBc90bA58079D677a29D
[SUCCESS] Successfully staked 5000 DAI in pool 'DaiPool_S2'
```

### 4. Opening Loan and Linking Protection
```bash
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Verbatim Output:**
```
[SUCCESS] New DAI Balance: 10000.0 DAI
[SUCCESS] GhostBuffer 'gbufr_S2' setup at: 0x602D595557beE16D4EbB88eA655350dBCC14e614
[SUCCESS] Vault 32127 (Loan: loan_S2) protected!
```

## Phase 3: Funding and Rescue

### 5. Funding GhostBuffer
```bash
npx hardhat gbufr fund --loan loan_S2 --pool DaiPool_S2 --drops 3 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] [Quote] Required Buffer: 1248.458946330237527738 DAI
[INFO] [Quote] Underwriter Premium: 15.39483636531398 DAI
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
[SUCCESS] Protection funded for loan 'loan_S2' via GhostBuffer 0x602D595557beE16D4EbB88eA655350dBCC14e614!
```

### 6. Market Stress and Automated Rescue (Debt Repayment)
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S2 --actor Bot_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] Bot Bot_S2 triggers protection for loan 'loan_S2'...
[INFO] Calling protect()...
[INFO] >>> INJECTED: 1248.458946330237527738 DAI into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.182057825332262493
[INFO] Amount injected: 1248.458946330237527738 DAI
[SUCCESS] Protection routine completed for loan 'loan_S2'!
```

## Phase 4: Verification

### 7. Introspection
```bash
npx hardhat gbufr introspect --loan loan_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] --- Loan Introspect: loan_S2 (CDP: 32127) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x602D595557beE16D4EbB88eA655350dBCC14e614
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 8751.54 DAI
[INFO] --------------------------------
[INFO] Health Factor: 1.1821
```
