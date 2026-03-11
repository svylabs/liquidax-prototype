# Reproducibility Guide: Scenario 4 (OneShot Repay)

This guide provides a comprehensive lifecycle for reproducing Scenario 4: **OneShot Repay Debt** on a MakerDAO vault.

## 1. Actor Preparation
To create necessary actors:
```bash
# Create Alice (Borrower)
npx hardhat actor create --name Alice_S4 --role borrower --scenario scenarios/scenario-4-reverify.json
```
**Output:**
```text
[INFO] Creating actor Alice_S4 with role borrower in scenario scenarios/scenario-4-reverify.json...
[INFO] Funding Alice_S4 at 0x1503B5d375cf8515aCcda3A1456e5e3E33809761 with 1.0 ETH...
[SUCCESS] Actor Alice_S4 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S4 --role underwriter --scenario scenarios/scenario-4-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S4 with role underwriter in scenario scenarios/scenario-4-reverify.json...
[INFO] Funding Bob_S4 at 0xBc185E0f83A27608845CC3C1359bcdcAB518E963 with 1.0 ETH...
[SUCCESS] Actor Bob_S4 created and funded!
```

## 2. Funding & System Setup
```bash
# Reset scenario state
cp scenarios/test-cli-flow.json scenarios/scenario-4-reverify.json

# Fund Alice & Bob
SCENARIO=scenarios/scenario-4-reverify.json ACTOR=Alice_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=scenarios/scenario-4-reverify.json ACTOR=Bob_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```

```bash
# Initialize protocol architecture
npx hardhat gbufr init --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0xAc8ceD9842f6F2dB737976BF919939e6a0E06574
[SUCCESS] ProtocolTreasury deployed at: 0xed654bCE5C48E4fd4d6750Ca9070fD24D27825aE
```

```bash
# Setup MakerDAO
SCENARIO=scenarios/scenario-4-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S4 (0x1503B5d375cf8515aCcda3A1456e5e3E33809761)...
Whitelisting Bob_S4 (0xBc185E0f83A27608845CC3C1359bcdcAB518E963)...
Maker setup complete.
```

```bash
# Deploy DAI Pool
npx hardhat pool deploy --name DaiPool_S4 --asset DAI --actor Alice_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'DaiPool_S4' with manager Alice_S4 for asset DAI...
[SUCCESS] InstantUnderwriterPool 'DaiPool_S4' deployed at: 0x4DF8cfc1bB07CB0C94A14C0a595B9471ccF729fb
```

## 3. Vault Operations & Protection Setup
```bash
# Bob opens a loan to get DAI for staking
npx hardhat loan open --name bob_liquidity_S4 --actor Bob_S4 --eth 20 --dai 30000 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'bob_liquidity_S4' depositing 20 ETH and borrowing 30000 DAI...
[INFO] Captured CDP ID: 32064
[SUCCESS] New DAI Balance: 30000.0 DAI
```

```bash
# Alice opens her protected loan
npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'loan_S4' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32065
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer (RepayDebt + OneShot)
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower Alice_S4 (CDP: 32065)...
[SUCCESS] GhostBuffer 'gbufr_S4' setup at: 0xC60CffC4be0B6cD2142c791C35305853F1ab8a65
```

```bash
npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32065 (Loan: loan_S4) to ProtectionContract 0xC60CffC4be0B6cD2142c791C35305853F1ab8a65 via Proxy...
[SUCCESS] Vault 32065 (Loan: loan_S4) protected!
```

```bash
# Bob stakes 20000 DAI in the pool
npx hardhat pool stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S4 staking 20000 DAI in pool 'DaiPool_S4'...
[SUCCESS] Successfully staked 20000 DAI in pool 'DaiPool_S4'
```

```bash
# Alice funds gbufr from pool
npx hardhat pool fund --name DaiPool_S4 --actor Alice_S4 --amount 2500.0 --duration 86400 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S4 purchasing protection from pool 'DaiPool_S4'...
[SUCCESS] Protection purchased from 'DaiPool_S4' and GhostBuffer funded!
```

## 4. Stress, Expiry & Recovery
```bash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[SUCCESS] Oracle price updated successfully!
```

```bash
# Execute OneShot Repayment
npx hardhat gbufr execute --loan loan_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bot default triggers protection for loan 'loan_S4'...
[INFO] >>> INJECTED: 2500.0 DAI into Vault
[SUCCESS] Rescued: 0.724137931034482758 -> 0.965517241379310344
```

```bash
# Fast-forward past Expiry
npx hardhat oracle forward --seconds 86401 --network localnet
```
**Output:**
```text
[INFO] Fast-forwarded time by 86401 seconds
```

```bash
# Recover Capital
npx hardhat gbufr emergency-exit --loan loan_S4 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S4 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S4
```
