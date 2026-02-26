# Simulation Log: Dynamic Band x Collateral Injection (Scenario 1)

This document provides a step-by-step reproducibility log for Scenario 1 of the Liquidax protocol, using refined pricing commands and the Dynamic Band strategy with Collateral Injection.

## Phase 1: Environment Setup

### 1. Initialize Scenario and Create Actors
```bash
rm -f scenarios/scenario-1-refined.json && echo '{"name": "Scenario 1 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-1-refined.json
npx hardhat actor create --name Alice_S1 --role borrower --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat actor create --name Bob_S1 --role underwriter --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat actor create --name Bot_S1 --role bot --scenario scenarios/scenario-1-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] Creating actor Alice_S1 with role borrower in scenario scenarios/scenario-1-refined.json...
[INFO] Funding Alice_S1 at 0x380C59489f5eC66472FF0f1C1E07eD2292FE4e78 with 1.0 ETH...
[SUCCESS] Actor Alice_S1 created and funded!

[INFO] Creating actor Bob_S1 with role underwriter in scenario scenarios/scenario-1-refined.json...
[INFO] Funding Bob_S1 at 0xC75E7989D0be148e359e220119a55842c6526cd0 with 1.0 ETH...
[SUCCESS] Actor Bob_S1 created and funded!

[INFO] Creating actor Bot_S1 with role bot in scenario scenarios/scenario-1-refined.json...
[INFO] Funding Bot_S1 at 0xF0eCDD989B315877a6617DB2dEeD3B64Ba6231ca with 1.0 ETH...
[SUCCESS] Actor Bot_S1 created and funded!
```

### 2. Initialize Protocol and Fund Actors
```bash
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-1-refined.json --network localnet
SCENARIO_PATH=scenarios/scenario-1-refined.json npx hardhat run scripts/fund-verification-actors.ts --network localnet
```
**Verbatim Output:**
```
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0x5a728a312897900d71Fa95F14468056E0c198F16
[SUCCESS] ProtocolTreasury deployed at: 0x88ff6F15385bB2638607345a1bFFd8780E45AAf5

Using scenario: scenarios/scenario-1-refined.json
Funding Alice_S1 (0x380C59489f5eC66472FF0f1C1E07eD2292FE4e78)...
Funding Bob_S1 (0xC75E7989D0be148e359e220119a55842c6526cd0)...
Funding Bot_S1 (0xF0eCDD989B315877a6617DB2dEeD3B64Ba6231ca)...
Whale 0x47ac0fb4f2d84898e4d9e7b4dab3c24507a6d503 has 4443.43 DAI
Wrapping 50 WETH for Alice_S1...
Wrapping 50 WETH for Bob_S1...
Wrapping 50 WETH for Bot_S1...
All actors funded in scenarios/scenario-1-refined.json
```

## Phase 2: Protocol Setup

### 3. Oracle Initialization and Pool Deployment
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat pool deploy --name WethPool --actor Bob_S1 --asset WETH --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat pool stake --name WethPool --amount 10 --actor Bob_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!

[INFO] Deploying InstantUnderwriterPool 'WethPool' with manager Bob_S1 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool' deployed at: 0xfCD70e599eE497A91D910b427438b29f79E67D11

[INFO] Bob_S1 staking 10 WETH in pool 'WethPool'...
[SUCCESS] Successfully staked 10 WETH in pool 'WethPool'
```

### 4. Opening Loan and Linking Protection
```bash
npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] DSProxy built at: 0x93361E375F169c94B2E3be8959d9929B7F164C83
[INFO] Opening named loan 'loan_S1' depositing 10 ETH and borrowing 10000 DAI...
[SUCCESS] New DAI Balance: 10000.0 DAI

[INFO] Deploying GhostBuffer for borrower Alice_S1 (CDP: 32125)...
[SUCCESS] GhostBuffer 'gbufr_S1' setup at: 0x1B5A2fd658e643581A0A95a44cc9B2743483c304

[INFO] Transferring Vault 32125 (Loan: loan_S1) to ProtectionContract 0x1B5A2fd658e643581A0A95a44cc9B2743483c304 via Proxy...
[SUCCESS] Vault 32125 (Loan: loan_S1) protected!
```

## Phase 3: Funding and Rescue

### 5. Funding GhostBuffer (Buyer Premium + Protocol Fee)
```bash
npx hardhat gbufr fund --loan loan_S1 --pool WethPool --drops 3 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] [Quote] Required Buffer: 0.836419753086419752 WETH
[INFO] [Quote] Underwriter Premium: 0.010312024353120243 WETH
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
[INFO] Buying protection: Paying 0.010312024353120243 WETH premium + 0.01 ETH fee...
[SUCCESS] Protection funded for loan 'loan_S1' via GhostBuffer 0x1B5A2fd658e643581A0A95a44cc9B2743483c304!
[INFO] Bot Gastank funded with 3 drops.
```

### 6. Market Stress and Automated Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S1 --actor Bot_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] Updating price to: 1500.00 (Manual)
[SUCCESS] Oracle price updated successfully!

[INFO] Bot Bot_S1 triggers protection for loan 'loan_S1'...
[INFO] Calling protect()...
[INFO] >>> INJECTED: 0.836419753086419752 WETH into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.121008939974457215
[INFO] Amount injected: 0.836419753086419752 WETH
[SUCCESS] Protection routine completed for loan 'loan_S1'!
```

## Phase 4: Verification

### 7. Introspection
```bash
npx hardhat gbufr introspect --loan loan_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Verbatim Output:**
```
[INFO] --- Loan Introspect: loan_S1 (CDP: 32125) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x1B5A2fd658e643581A0A95a44cc9B2743483c304
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 10.8364 ETH
[INFO] Health Factor: 1.1210
[INFO] Liquidation Price: ~$1338.08
```
