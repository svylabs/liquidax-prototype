# Reproducibility Guide: Scenario 1 (Dynamic Injection)

This guide provides a comprehensive lifecycle for reproducing Scenario 1: **Dynamic Band Injection** on a MakerDAO vault.

## 1. Actor Preparation
Actors are defined in the scenario JSON. To create new ones (randomly generated and funded):
```bash
# Create Alice (Borrower)
npx hardhat actor create --name Alice_S1 --role borrower --scenario scenarios/scenario-1-reverify.json
```
**Output:**
```text
[INFO] Creating actor Alice_S1 with role borrower in scenario scenarios/scenario-1-reverify.json...
[INFO] Funding Alice_S1 at 0xAbF4090A7d58a09B70Ed1ec9Cc1405A64E813842 with 1.0 ETH...
[SUCCESS] Actor Alice_S1 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S1 --role underwriter --scenario scenarios/scenario-1-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S1 with role underwriter in scenario scenarios/scenario-1-reverify.json...
[INFO] Funding Bob_S1 at 0x2Fe21827522FD393C408B6E5E60b98De1bC37d15 with 1.0 ETH...
[SUCCESS] Actor Bob_S1 created and funded!
```

> [!NOTE]
> If actors already exist in your scenario file, you can skip this step.

## 2. Funding & System Setup
```bash
# Reset scenario state (starting from a clean template)
cp scenarios/test-cli-flow.json scenarios/scenario-1-reverify.json

# Fund Alice & Bob with more ETH for vault operations
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```
**Output:**
```text
[INFO] Funding Alice_S1 (0xAbF4090A7d58a09B70Ed1ec9Cc1405A64E813842) with 100 ETH from deployer...
[SUCCESS] Funded Alice_S1.
```

```bash
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```
**Output:**
```text
[INFO] Funding Bob_S1 (0x2Fe21827522FD393C408B6E5E60b98De1bC37d15) with 100 ETH from deployer...
[SUCCESS] Funded Bob_S1.
```

```bash
# Setup MakerDAO (Whitelisting and Price Sync)
SCENARIO=scenarios/scenario-1-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S1 (0xAbF4090A7d58a09B70Ed1ec9Cc1405A64E813842)...
Whitelisting Bob_S1 (0x2Fe21827522FD393C408B6E5E60b98De1bC37d15)...
Whitelisting Bot_S1 (0xD4E623a0b25eCCb95c6eb3183222E4FA72fB099c)...
Poking spotter...
Maker setup complete.
```

```bash
# Deploy WETH Pool
npx hardhat pool deploy --name WethPool_S1 --asset WETH --strategy SimpleDiscountRecoveryStrategy --actor Alice_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'WethPool_S1' with manager Alice_S1 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool_S1' deployed at: 0x74105f184e0F505B2542218252db9882D2BB4F01
```

## 3. Vault Operations & Protection Setup
```bash
# Alice opens protected loan
npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0xAbF4090A7d58a09B70Ed1ec9Cc1405A64E813842 (Alice_S1)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x4D455c3554FF1D699eFD7B1A9C587b05Cf1b0908
[INFO] Opening named loan 'loan_S1' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32015
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0x3ce3575fcE890C96B75b3cFda0798BDD12b9A5aD
```

```bash
npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower Alice_S1 (CDP: 32015)...
[SUCCESS] GhostBuffer 'gbufr_S1' setup at: 0x968A51d4151bEA12b6784dD9FE29457a3C8e5BCd
```

```bash
npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32015 (Loan: loan_S1) to ProtectionContract 0x968A51d4151bEA12b6784dD9FE29457a3C8e5BCd via Proxy...
[SUCCESS] Vault 32015 (Loan: loan_S1) protected!
```

```bash
# Bob wraps ETH and stakes in pool
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=20 npx hardhat run scripts/wrap-eth.ts --network localnet
```
**Output:**
```text
[INFO] Bob_S1 wrapping 20 ETH into WETH...
[SUCCESS] Bob_S1 now has WETH.
```

```bash
npx hardhat pool stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S1 staking 15.0 WETH in pool 'WethPool_S1'...
[SUCCESS] Successfully staked 15.0 WETH in pool 'WethPool_S1'
```

```bash
# Alice purchases protection
SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=5 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool fund --name WethPool_S1 --actor Alice_S1 --amount 1.0 --duration 86400 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S1 purchasing protection from pool 'WethPool_S1'...
[SUCCESS] Protection purchased from 'WethPool_S1' and GhostBuffer funded!
```

## 4. Stress, Expiry & Recovery
```bash
# Simulate Market Crash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[SUCCESS] Oracle price updated successfully!
```

```bash
# Trigger Rescue Protection
npx hardhat gbufr execute --loan loan_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bot default triggers protection for loan 'loan_S1'...
[INFO] >>> INJECTED: 1.0 WETH into Vault
[SUCCESS] Rescued: 0.724137931034482758 -> 0.796551724137931034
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
npx hardhat gbufr emergency-exit --loan loan_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S1...
[SUCCESS] Emergency Recovery Completed!
[INFO] Amount Recovered: 0.0 WETH, 0.0 DAI
[SUCCESS] Emergency exit triggered for loan loan_S1
```

## 5. Underwriter Liquidity Recovery
After the emergency recovery, the pool has reclaimed the assets. Underwriters can now withdraw their accrued fees and original stake (including any recovered collateral).

```bash
# Bob withdraws fees (accrued premium from Alice's protection purchase)
npx hardhat pool withdraw-fees --name WethPool_S1 --actor Bob_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S1 withdrawing 0.000410958904109589 WETH fees from pool 'WethPool_S1'...
[SUCCESS] Successfully withdrawn fees for Bob_S1 from pool 'WethPool_S1'
```

```bash
# Bob withdraws his original stake
npx hardhat pool withdraw-stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario scenarios/scenario-1-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S1 withdrawing 15.0 WETH stake from pool 'WethPool_S1'...
[SUCCESS] Successfully withdrawn 15.0 WETH stake for Bob_S1 from pool 'WethPool_S1'
```
