# Reproducibility Guide: Scenario 2 (Dynamic Repay)

This guide provides a comprehensive lifecycle for reproducing Scenario 2: **Dynamic Band Repayment** on a MakerDAO vault.

## 1. Actor Preparation
To create the necessary actors (randomly generated and funded):
```bash
# Create Alice (Borrower)
npx hardhat actor create --name Alice_S2 --role borrower --scenario scenarios/scenario-2-reverify.json
```
**Output:**
```text
[INFO] Creating actor Alice_S2 with role borrower in scenario scenarios/scenario-2-reverify.json...
[INFO] Funding Alice_S2 at 0xfBBDbC90Ed4aC09E8adD0B55D59b9588aB556A5F with 1.0 ETH...
[SUCCESS] Actor Alice_S2 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S2 --role underwriter --scenario scenarios/scenario-2-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S2 with role underwriter in scenario scenarios/scenario-2-reverify.json...
[INFO] Funding Bob_S2 at 0xD4E623a0b25eCCb95c6eb3183222E4FA72fB099c with 1.0 ETH...
[SUCCESS] Actor Bob_S2 created and funded!
```

## 2. Funding & System Setup
```bash
# Reset scenario state
cp scenarios/test-cli-flow.json scenarios/scenario-2-reverify.json

# Fund Alice & Bob
SCENARIO=scenarios/scenario-2-reverify.json ACTOR=Alice_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=scenarios/scenario-2-reverify.json ACTOR=Bob_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```

```bash
# Initialize protocol architecture (Governance & Treasury)
npx hardhat gbufr init --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0xEb96D1e9196b0521cc588EcbB59f776272C24Ab2
[SUCCESS] ProtocolTreasury deployed at: 0x8f2766099309289659e988Dcb24f2b6FC2E9F90e
```

```bash
# Setup MakerDAO
SCENARIO=scenarios/scenario-2-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S2 (0xfBBDbC90Ed4aC09E8adD0B55D59b9588aB556A5F)...
Whitelisting Bob_S2 (0xD4E623a0b25eCCb95c6eb3183222E4FA72fB099c)...
Maker setup complete.
```

```bash
# Deploy DAI Pool
npx hardhat pool deploy --name DaiPool_S2 --asset DAI --actor Alice_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'DaiPool_S2' with manager Alice_S2 for asset DAI...
[SUCCESS] InstantUnderwriterPool 'DaiPool_S2' deployed at: 0xAc8ceD9842f6F2dB737976BF919939e6a0E06574
```

## 3. Vault Operations & Protection Setup
```bash
# Bob opens a loan to get DAI for staking
npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'bob_liquidity' depositing 20 ETH and borrowing 30000 DAI...
[INFO] Captured CDP ID: 32061
[SUCCESS] New DAI Balance: 30000.0 DAI
```

```bash
# Alice opens her protected loan
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'loan_S2' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32062
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower Alice_S2 (CDP: 32062)...
[SUCCESS] GhostBuffer 'gbufr_S2' setup at: 0x981882194380E621764658B864115e8bF9dD948c
```

```bash
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32062 (Loan: loan_S2) to ProtectionContract 0x981882194380E621764658B864115e8bF9dD948c via Proxy...
[SUCCESS] Vault 32062 (Loan: loan_S2) protected!
```

```bash
# Bob stakes 20000 DAI in the pool
npx hardhat pool stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S2 staking 20000 DAI in pool 'DaiPool_S2'...
[SUCCESS] Successfully staked 20000 DAI in pool 'DaiPool_S2'
```

```bash
# Alice funds gbufr from pool
npx hardhat pool fund --name DaiPool_S2 --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S2 purchasing protection from pool 'DaiPool_S2'...
[SUCCESS] Protection purchased from 'DaiPool_S2' and GhostBuffer funded!
```

## 4. Stress, Expiry & Recovery
```bash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[SUCCESS] Oracle price updated successfully!
```

```bash
# Execute Dynamic Repayment
npx hardhat gbufr execute --loan loan_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bot default triggers protection for loan 'loan_S2'...
[INFO] >>> INJECTED: 2000.0 DAI into Vault
[SUCCESS] Rescued: 0.724137931034482758 -> 0.905172413793103448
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
npx hardhat gbufr emergency-exit --loan loan_S2 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S2 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S2
```
