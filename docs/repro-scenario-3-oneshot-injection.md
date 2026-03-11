# Reproducibility Guide: Scenario 3 (OneShot Injection)

This guide provides a comprehensive lifecycle for reproducing Scenario 3: **OneShot Collateral Injection** on a MakerDAO vault.

## 1. Actor Preparation
To create necessary actors:
```bash
# Create Alice (Borrower)
npx hardhat actor create --name Alice_S3 --role borrower --scenario scenarios/scenario-3-reverify.json
```
**Output:**
```text
[INFO] Creating actor Alice_S3 with role borrower in scenario scenarios/scenario-3-reverify.json...
[INFO] Funding Alice_S3 at 0xdB1e7BA6fD20DE23efD2Cf258b59DdAAe8096277 with 1.0 ETH...
[SUCCESS] Actor Alice_S3 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S3 --role underwriter --scenario scenarios/scenario-3-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S3 with role underwriter in scenario scenarios/scenario-3-reverify.json...
[INFO] Funding Bob_S3 at 0x9759A6Ac90977b93B58547B4A71c78317f391A28 with 1.0 ETH...
[SUCCESS] Actor Bob_S3 created and funded!
```

## 2. Funding & System Setup
```bash
# Reset scenario state
cp scenarios/test-cli-flow.json scenarios/scenario-3-reverify.json

# Fund Alice & Bob
SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Bob_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```

```bash
# Initialize protocol architecture
npx hardhat gbufr init --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
[SUCCESS] ProtocolTreasury deployed at: 0xEb96D1e9196b0521cc588EcbB59f776272C24Ab2
```

```bash
# Setup MakerDAO
SCENARIO=scenarios/scenario-3-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S3 (0xdB1e7BA6fD20DE23efD2Cf258b59DdAAe8096277)...
Whitelisting Bob_S3 (0x9759A6Ac90977B93B58547B4A71c78317F391A28)...
Maker setup complete.
```

```bash
# Deploy WETH Pool
npx hardhat pool deploy --name WethPool_S3 --asset WETH --actor Alice_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'WethPool_S3' with manager Alice_S3 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool_S3' deployed at: 0xAc8ceD9842f6F2dB737976BF919939e6a0E06574
```

## 3. Vault Operations & Protection Setup
```bash
# Alice opens her protected loan
npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'loan_S3' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32063
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer (CollateralInjection + OneShot)
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --duration 1 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying GhostBuffer for borrower Alice_S3 (CDP: 32063)...
[SUCCESS] GhostBuffer 'gbufr_S3' setup at: 0xed654bCE5C48E4fd4d6750Ca9070fD24D27825aE
```

```bash
npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32063 (Loan: loan_S3) to ProtectionContract 0xed654bCE5C48E4fd4d6750Ca9070fD24D27825aE via Proxy...
[SUCCESS] Vault 32063 (Loan: loan_S3) protected!
```

```bash
# Alice wraps ETH and stakes in pool
SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S3 staking 5.0 WETH in pool 'WethPool_S3'...
[SUCCESS] Successfully staked 5.0 WETH in pool 'WethPool_S3'
```

```bash
# Alice funds gbufr from pool
npx hardhat pool fund --name WethPool_S3 --actor Alice_S3 --amount 1.0 --duration 86400 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S3 purchasing protection from pool 'WethPool_S3'...
[SUCCESS] Protection purchased from 'WethPool_S3' and GhostBuffer funded!
```

## 4. Stress, Expiry & Recovery
```bash
npx hardhat oracle update --price 1050 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[SUCCESS] Oracle price updated successfully!
```

```bash
# Execute OneShot Injection
npx hardhat gbufr execute --loan loan_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bot default triggers protection for loan 'loan_S3'...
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
npx hardhat gbufr emergency-exit --loan loan_S3 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S3 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S3
```
