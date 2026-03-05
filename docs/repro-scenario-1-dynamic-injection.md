# Scenario 1: Dynamic Band x Collateral Injection
**Goal**: Stabilize a vault by injecting WETH collateral across multiple price drops.

### Step 1: Initialize Environment
```bash
rm -f scenarios/scenario-1-refined.json && echo '{"name": "Scenario 1 Refined", "actors": [], "system": {}, "parameters": {}}' > scenarios/scenario-1-refined.json
```

### Step 2: Create Actors
```bash
npx hardhat actor create --name Alice_S1 --role borrower --funding 100 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Creating actor Alice_S1 with role borrower in scenario scenarios/scenario-1-refined.json...
[INFO] Funding Alice_S1 at 0x3840b6695d2f509d3b6c54fBdE577952f879b826 with 100 ETH...
[SUCCESS] Actor Alice_S1 created and funded!
```

```bash
npx hardhat actor create --name Bob_S1 --role underwriter --funding 100 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Creating actor Bob_S1 with role underwriter in scenario scenarios/scenario-1-refined.json...
[INFO] Funding Bob_S1 at 0x1f201c2816Ba702774e4aC0f597856f66d488457 with 100 ETH...
[SUCCESS] Actor Bob_S1 created and funded!
```

```bash
npx hardhat actor create --name Bot_S1 --role bot --funding 10 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Creating actor Bot_S1 with role bot in scenario scenarios/scenario-1-refined.json...
[INFO] Funding Bot_S1 at 0x7d82a4057289fCCe5a9d12888417ea51F2A7C598 with 10 ETH...
[SUCCESS] Actor Bot_S1 created and funded!
```

### Step 3: Protocol & Pool Setup
```bash
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0x432eb48E8c1ee498c75C9a0B66e2cBb37023E80C
[SUCCESS] ProtocolTreasury deployed at: 0x3F365f9f77DaA88c2521f5d848558a351aA99e86
```

```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Current Oracle Price: $1499.999999999999999999999999999
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

```bash
npx hardhat actor wrap --actor Bob_S1 --amount 20 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
Wrapping 20 ETH for Bob_S1...
Done! New WETH Balance: 20.0 WETH
```

```bash
npx hardhat pool deploy --name WethPool_S1 --actor Bob_S1 --asset WETH --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Deploying InstantUnderwriterPool 'WethPool_S1' with manager Bob_S1 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool_S1' deployed at: 0x50a95eFf3166445D1464B9F68Ce425975945f855
```

```bash
npx hardhat pool stake --name WethPool_S1 --amount 10 --actor Bob_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Bob_S1 staking 10 WETH in pool 'WethPool_S1'...
[SUCCESS] Successfully staked 10 WETH in pool 'WethPool_S1'
```

### Step 4: Vault & Protection Setup
```bash
npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Using wallet: 0x3840b6695d2f509d3b6c54fBdE577952f879b826 (Alice_S1)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xD8E6951058C6b568A2895850d8113882B659333D
[INFO] Opening named loan 'loan_S1' depositing 10 ETH and borrowing 10000 DAI...
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --duration 30 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Deploying GhostBuffer 'gbufr_S1' for loan 'loan_S1' (Mechanism: CollateralInjection, Strategy: DynamicBand)...
[SUCCESS] GhostBuffer 'gbufr_S1' deployed at: 0x5e16283d743acb580cd118F429ff5c0eFE777701
```

```bash
npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Transferring Vault 32152 (Loan: loan_S1) to ProtectionContract 0x5e16283d743acb580cd118F429ff5c0eFE777701 via Proxy...
[SUCCESS] Vault 32152 (Loan: loan_S1) protected!
```

### Step 5: Protection Lifecycle
```bash
npx hardhat actor wrap --actor Alice_S1 --amount 1 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat gbufr quote --loan loan_S1 --pool WethPool_S1 --drops 3 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
Wrapping 1 ETH for Alice_S1...
Done! New WETH Balance: 1.0 WETH
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 0.836419753086419752 WETH
[INFO] [Quote] Underwriter Premium: 0.010312024353120243 WETH
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
```

```bash
npx hardhat gbufr fund --loan loan_S1 --pool WethPool_S1 --drops 3 --duration 30 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] Buying protection for loan 'loan_S1' from Pool 0x50a95eFf3166445D1464B9F68Ce425975945f855...
[INFO] Approving 0.010312024353120243 WETH for premium...
[SUCCESS] Protection funded for loan 'loan_S1' via GhostBuffer 0x5e16283d743acb580cd118F429ff5c0eFE777701!
```

### Step 6: Trigger Rescue
```bash
npx hardhat oracle update --price 1500 --scenario scenarios/scenario-1-refined.json --network localnet
npx hardhat gbufr execute --loan loan_S1 --actor Bot_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[SUCCESS] Oracle price updated successfully!
[INFO] Bot Bot_S1 triggers protection for loan 'loan_S1'...
[INFO] >>> INJECTED: 0.836419753086419752 WETH into Vault
[SUCCESS] Rescued: 1.034482758620689655 -> 1.121008939974457215
[SUCCESS] Protection routine completed for loan 'loan_S1'!
```

### Step 7: Final Introspection
```bash
npx hardhat gbufr introspect --loan loan_S1 --scenario scenarios/scenario-1-refined.json --network localnet
```
**Output**:
```text
[INFO] --- Loan Introspect: loan_S1 (CDP: 32152) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x5e16283d743acb580cd118F429ff5c0eFE777701
[INFO] Buffer: 0.00 WETH
[INFO] Collateral: 10.8364 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $1500.00
[INFO] Health Factor: 1.1210
```
