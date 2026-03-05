# Scenario 4: One Shot x Repay Debt
**Goal**: Stabilize a vault by repaying a fixed amount of DAI debt in a single rescue.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-4-refined.json && echo '{"name": "Scenario 4 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-4-refined.json
```

### Step 2: Create Actors
```bash
npx hardhat actor create --name Alice_S4 --role borrower --funding 100 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat actor create --name Bob_S4 --role underwriter --funding 100 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat actor create --name Bot_S4 --role bot --funding 10 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] Actor Alice_S4 created and funded!
[SUCCESS] Actor Bob_S4 created and funded!
[SUCCESS] Actor Bot_S4 created and funded!
```

### Step 3: Protocol & Liquidity Setup
```bash
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-4-refined.json --network localnet

# Bootstrapping DAI Liquidity (Underwriter Bob)
npx hardhat loan open --name bob_liquidity_S4 --actor Bob_S4 --eth 10 --dai 15000 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat pool deploy --name DaiPool_S4 --actor Bob_S4 --asset DAI --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat pool stake --name DaiPool_S4 --amount 8000 --actor Bob_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] New DAI Balance: 15000.0 DAI (Bob)
[SUCCESS] InstantUnderwriterPool 'DaiPool_S4' deployed at: 0x56E6200931d9CA3a22af86D8BDB75Eace1255f3c
[SUCCESS] Successfully staked 8000 DAI in pool 'DaiPool_S4'
```

### Step 4: Vault & Protection Setup
```bash
npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 30 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] New DAI Balance: 10000.0 DAI (Alice)
[SUCCESS] GhostBuffer 'gbufr_S4' deployed at: 0xbfc6E3A6637eebbf3c30d5d01fECAf3Bacb0616E
[SUCCESS] Vault 32157 (Loan: loan_S4) protected!
```

### Step 5: Protection Lifecycle
```bash
npx hardhat gbufr quote --loan loan_S4 --pool DaiPool_S4 --amount 2500 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output**:
```text
[INFO] [Quote] Using manual buffer amount: 2500 DAI
[INFO] [Quote] Required Buffer: 2500 DAI
[INFO] [Quote] Underwriter Premium: 30.821917808219178082 DAI
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
```

```bash
npx hardhat gbufr fund --loan loan_S4 --pool DaiPool_S4 --amount 2500 --duration 30 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output**:
```text
[INFO] Buying protection for loan 'loan_S4' from Pool 0x56E6200931d9CA3a22af86D8BDB75Eace1255f3c...
[SUCCESS] Protection funded for loan 'loan_S4' via GhostBuffer 0xbfc6E3A6637eebbf3c30d5d01fECAf3Bacb0616E!
```

### Step 6: Trigger Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-4-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S4 --actor Bot_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output**:
```text
[SUCCESS] Oracle price updated successfully!
[INFO] Bot Bot_S4 triggers protection for loan 'loan_S4'...
[INFO] >>> INJECTED: 2500.0 DAI into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.379310344827586206
[SUCCESS] Protection routine completed for loan 'loan_S4'!
```

### Step 7: Final Introspection
```bash
npx hardhat gbufr introspect --loan loan_S4 --scenario scenarios/scenario-4-refined.json --network localnet
```
**Output**:
```text
[INFO] --- Loan Introspect: loan_S4 (CDP: 32157) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xbfc6E3A6637eebbf3c30d5d01fECAf3Bacb0616E
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 7500.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1500.00
[INFO] Health Factor: 1.3793
```
