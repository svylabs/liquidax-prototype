# Scenario 2: Dynamic Band x Repay Debt
**Goal**: Stabilize a vault by repaying debt across multiple price drops.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-2-refined.json && echo '{"name": "Scenario 2 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-2-refined.json
```

### Step 2: Create Actors
```bash
npx hardhat actor create --name Alice_S2 --role borrower --funding 100 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat actor create --name Bob_S2 --role underwriter --funding 100 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat actor create --name Bot_S2 --role bot --funding 10 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] Actor Alice_S2 created and funded!
[SUCCESS] Actor Bob_S2 created and funded!
[SUCCESS] Actor Bot_S2 created and funded!
```

### Step 3: Protocol & Liquidity Setup
```bash
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-2-refined.json --network localnet

# Bootstrapping DAI Liquidity (Underwriter Bob)
npx hardhat loan open --name bob_liquidity_S2 --actor Bob_S2 --eth 10 --dai 15000 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output**:
```text
[INFO] Opening named loan 'bob_liquidity_S2' depositing 10 ETH and borrowing 15000 DAI...
[SUCCESS] New DAI Balance: 15000.0 DAI
```

```bash
npx hardhat pool deploy --name DaiPool_S2 --actor Bob_S2 --asset DAI --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat pool stake --name DaiPool_S2 --amount 5000 --actor Bob_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output**:
```text
[SUCCESS] InstantUnderwriterPool 'DaiPool_S2' deployed at: 0x47e0996E27265CEba4503C7A87e144498308D649
[SUCCESS] Successfully staked 5000 DAI in pool 'DaiPool_S2'
```

### Step 4: Vault & Protection Setup
```bash
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 30 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] New DAI Balance: 10000.0 DAI (Alice)
[SUCCESS] GhostBuffer 'gbufr_S2' deployed at: 0xDAF5F4b3485b781B0416E724286a3d76D0Be06b3
[SUCCESS] Vault 32154 (Loan: loan_S2) protected!
```

### Step 5: Protection Lifecycle
```bash
npx hardhat gbufr quote --loan loan_S2 --pool DaiPool_S2 --drops 3 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output**:
```text
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 1248.458946330237527738 DAI
[INFO] [Quote] Underwriter Premium: 15.468233333333333333 DAI
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
```

```bash
npx hardhat gbufr fund --loan loan_S2 --pool DaiPool_S2 --drops 3 --duration 30 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output**:
```text
[INFO] Buying protection for loan 'loan_S2' from Pool 0x47e0996E27265CEba4503C7A87e144498308D649...
[SUCCESS] Protection funded for loan 'loan_S2' via GhostBuffer 0xDAF5F4b3485b781B0416E724286a3d76D0Be06b3!
```

### Step 6: Trigger Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-2-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S2 --actor Bot_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output**:
```text
[SUCCESS] Oracle price updated successfully!
[INFO] Bot Bot_S2 triggers protection for loan 'loan_S2'...
[INFO] >>> INJECTED: 1248.458946330237527738 DAI into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.182057825332262493
[SUCCESS] Protection routine completed for loan 'loan_S2'!
```

### Step 7: Final Introspection
```bash
npx hardhat gbufr introspect --loan loan_S2 --scenario scenarios/scenario-2-refined.json --network localnet
```
**Output**:
```text
[INFO] --- Loan Introspect: loan_S2 (CDP: 32154) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0xDAF5F4b3485b781B0416E724286a3d76D0Be06b3
[INFO] Buffer: 0.00 DAI
[INFO] Collateral: 10.0000 ETH
[INFO] Debt (approx): 8751.54 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1500.00
[INFO] Health Factor: 1.1821
```
