# Definitive Verification Guide: Scenarios 1-4

This guide provides the exact commands and verbatim outputs for reproducing the complete lifecycle of all four core protocol scenarios, starting from a clean slate.

> [!IMPORTANT]
> Ensure localnet is running (`npm run localnet:prepare` then `npm run localnet:start`) before starting.

---

## 🛡️ Scenario 1: Dynamic Collateral Injection
**Mechanism**: Collateral Injection | **Strategy**: Dynamic Band

### 1.1 Actor Preparation
```bash
# Reset scenario state (clean template)
cp scenarios/test-cli-flow.json scenarios/scenario-1-reverify.json

# Create Actors
npx hardhat actor create --name Alice_S1 --role borrower --scenario scenarios/scenario-1-reverify.json
# Output: [SUCCESS] Actor Alice_S1 created and funded!

npx hardhat actor create --name Bob_S1 --role underwriter --scenario scenarios/scenario-1-reverify.json
# Output: [SUCCESS] Actor Bob_S1 created and funded!
```

### 1.2 Setup & Funding
```bash
# Fund with additional ETH
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet

# Setup MakerDAO
SCENARIO=scenarios/scenario-1-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
# Output: OSM Addr: 0x81FE... Deployer made ward on OSM. Maker setup complete.
```

### 1.3 Protection Lifecycle
```bash
# Deploy Pool
npx hardhat pool deploy --name WethPool_S1 --asset WETH --actor Alice_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [SUCCESS] InstantUnderwriterPool 'WethPool_S1' deployed at: 0xed65...

# Open Vault
npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [INFO] Captured CDP ID: 32060 [SUCCESS] New DAI Balance: 10000.0 DAI

# Setup GhostBuffer
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [SUCCESS] GhostBuffer 'gbufr_S1' setup at: 0x9818...

# Link & Fund
npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=20 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario scenarios/scenario-1-reverify.json --network localnet
npx hardhat pool fund --name WethPool_S1 --actor Alice_S1 --amount 1.0 --duration 86400 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [SUCCESS] Protection purchased from 'WethPool_S1' and GhostBuffer funded!
```

### 1.4 Stress & Recovery
```bash
# Drop Price
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [SUCCESS] Oracle price updated successfully!

# Rescue Execution
npx hardhat gbufr execute --loan loan_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [INFO] >>> INJECTED: 1.0 WETH into Vault [SUCCESS] Rescued: 0.724 -> 0.796

# Expiry & Emergency Exit
npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S1 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet
# Output: [SUCCESS] Emergency exit triggered for loan loan_S1
```

---

## 🛡️ Scenario 2: Dynamic Debt Repayment
**Mechanism**: Repay Debt | **Strategy**: Dynamic Band

### 2.1 Actor Preparation
```bash
cp scenarios/test-cli-flow.json scenarios/scenario-2-reverify.json
npx hardhat actor create --name Alice_S2 --role borrower --scenario scenarios/scenario-2-reverify.json
npx hardhat actor create --name Bob_S2 --role underwriter --scenario scenarios/scenario-2-reverify.json
```

### 2.2 Setup
```bash
# Initialize protocol
npx hardhat gbufr init --scenario scenarios/scenario-2-reverify.json --network localnet
# Output: [SUCCESS] ProtocolGovernance deployed at: 0xEb96... ProtocolTreasury deployed at: 0x8f27...

SCENARIO=scenarios/scenario-2-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
npx hardhat pool deploy --name DaiPool_S2 --asset DAI --actor Alice_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
# Output: [SUCCESS] InstantUnderwriterPool 'DaiPool_S2' deployed at: 0xAc8c...
```

### 2.3 Lifecycle
```bash
# Setup Buffer & Link
npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet

# Bob stakes (Bob uses a loan to get DAI)
npx hardhat pool stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat pool fund --name DaiPool_S2 --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
# Output: [SUCCESS] Protection purchased from 'DaiPool_S2' and GhostBuffer funded!
```

### 2.4 Stress & Recovery
```bash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat gbufr execute --loan loan_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
# Output: [INFO] >>> INJECTED: 2000.0 DAI into Vault [SUCCESS] Rescued: 0.724 -> 0.905

npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S2 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
# Output: [SUCCESS] Emergency exit triggered for loan loan_S2
```

---

## 🛡️ Scenario 3: OneShot Collateral Injection
**Mechanism**: Collateral Injection | **Strategy**: OneShot

### 3.1 Actor Preparation
```bash
cp scenarios/test-cli-flow.json scenarios/scenario-3-reverify.json
npx hardhat actor create --name Alice_S3 --role borrower --scenario scenarios/scenario-3-reverify.json
npx hardhat actor create --name Bob_S3 --role underwriter --scenario scenarios/scenario-3-reverify.json
```

### 3.2 Setup & Protection
```bash
npx hardhat gbufr init --scenario scenarios/scenario-3-reverify.json --network localnet
SCENARIO=scenarios/scenario-3-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
npx hardhat pool deploy --name WethPool_S3 --asset WETH --actor Alice_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --duration 1 --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet

# Alice stakes and funds
SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat pool fund --name WethPool_S3 --actor Alice_S3 --amount 1.0 --duration 86400 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```

### 3.3 Stress & Recovery
```bash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat gbufr execute --loan loan_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
# Output: [INFO] >>> INJECTED: 1.0 WETH into Vault [SUCCESS] Rescued: 0.724 -> 0.796

npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S3 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
# Output: [SUCCESS] Emergency exit triggered for loan loan_S3
```

---

## 🛡️ Scenario 4: OneShot Debt Repayment
**Mechanism**: Repay Debt | **Strategy**: OneShot

### 4.1 Actor Preparation
```bash
cp scenarios/test-cli-flow.json scenarios/scenario-4-reverify.json
npx hardhat actor create --name Alice_S4 --role borrower --scenario scenarios/scenario-4-reverify.json
npx hardhat actor create --name Bob_S4 --role underwriter --scenario scenarios/scenario-4-reverify.json
```

### 4.2 Setup & Protection
```bash
npx hardhat gbufr init --scenario scenarios/scenario-4-reverify.json --network localnet
SCENARIO=scenarios/scenario-4-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
npx hardhat pool deploy --name DaiPool_S4 --asset DAI --actor Alice_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat loan open --name bob_liquidity_S4 --actor Bob_S4 --eth 20 --dai 30000 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat pool stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat pool fund --name DaiPool_S4 --actor Alice_S4 --amount 2500.0 --duration 86400 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```

### 4.3 Stress & Recovery
```bash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat gbufr execute --loan loan_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
# Output: [INFO] >>> INJECTED: 2500.0 DAI into Vault [SUCCESS] Rescued: 0.724 -> 0.965

npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S4 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
# Output: [SUCCESS] Emergency exit triggered for loan loan_S4
```
