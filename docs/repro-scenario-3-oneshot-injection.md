# Scenario 3: One Shot x Collateral Injection
**Goal**: Stabilize a vault by injecting a fixed amount of WETH collateral in a single rescue.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-3-refined.json && echo '{"name": "Scenario 3 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-3-refined.json
```

### Step 2: Create Actors
```bash
npx hardhat actor create --name Alice_S3 --role borrower --funding 100 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat actor create --name Bob_S3 --role underwriter --funding 100 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat actor create --name Bot_S3 --role bot --funding 10 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] Actor Alice_S3 created and funded!
[SUCCESS] Actor Bob_S3 created and funded!
[SUCCESS] Actor Bot_S3 created and funded!
```

### Step 3: Protocol & Pool Setup
```bash
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-3-refined.json --network localnet

# Bob wraps ETH for the WETH Pool
npx hardhat actor wrap --actor Bob_S3 --amount 20 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat pool deploy --name WethPool_S3 --actor Bob_S3 --asset WETH --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat pool stake --name WethPool_S3 --amount 10 --actor Bob_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] ProtocolGovernance deployed at: 0x0009576547259Dcb11E8BD5932031bEB0A02Dc08
[SUCCESS] Oracle price updated successfully!
Wrapping 20 ETH for Bob_S3...
[SUCCESS] InstantUnderwriterPool 'WethPool_S3' deployed at: 0xf552f440Ad054C34eDBBcc30d52Ac5ca06019A13
[SUCCESS] Successfully staked 10 WETH in pool 'WethPool_S3'
```

### Step 4: Vault & Protection Setup
```bash
npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --duration 30 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output Highlights**:
```text
[SUCCESS] New DAI Balance: 10000.0 DAI (Alice)
[SUCCESS] GhostBuffer 'gbufr_S3' deployed at: 0x827Df30a8880B59B98F495f899b8D9893B93C835
[SUCCESS] Vault 32155 (Loan: loan_S3) protected!
```

### Step 5: Protection Lifecycle
```bash
# Alice wraps ETH for premium payment
npx hardhat actor wrap --actor Alice_S3 --amount 1 --scenario scenarios/scenario-3-refined.json --network localnet

npx hardhat gbufr quote --loan loan_S3 --pool WethPool_S3 --amount 1.0 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output**:
```text
Wrapping 1 ETH for Alice_S3...
[INFO] [Quote] Using manual buffer amount: 1.0 WETH
[INFO] [Quote] Required Buffer: 1.0 WETH
[INFO] [Quote] Underwriter Premium: 0.012328767123287671 WETH
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
```

```bash
npx hardhat gbufr fund --loan loan_S3 --pool WethPool_S3 --amount 1.0 --duration 30 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output**:
```text
[INFO] Buying protection for loan 'loan_S3' from Pool 0xf552f440Ad054C34eDBBcc30d52Ac5ca06019A13...
[SUCCESS] Protection funded for loan 'loan_S3' via GhostBuffer 0x827Df30a8880B59B98F495f899b8D9893B93C835!
```

### Step 6: Trigger Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-3-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S3 --actor Bot_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output**:
```text
[SUCCESS] Oracle price updated successfully!
[INFO] Bot Bot_S3 triggers protection for loan 'loan_S3'...
[INFO] >>> INJECTED: 1.0 WETH into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.13793103448275862
[SUCCESS] Protection routine completed for loan 'loan_S3'!
```

### Step 7: Final Introspection
```bash
npx hardhat gbufr introspect --loan loan_S3 --scenario scenarios/scenario-3-refined.json --network localnet
```
**Output**:
```text
[INFO] --- Loan Introspect: loan_S3 (CDP: 32155) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x827Df30a8880B59B98F495f899b8D9893B93C835
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 11.0000 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1500.00
[INFO] Health Factor: 1.1379
```
