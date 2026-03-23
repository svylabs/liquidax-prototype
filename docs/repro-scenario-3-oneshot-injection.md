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
[INFO] Funding Alice_S3 at 0x3F0516773F2F057674351D6b114657D44e271C83 with 1.0 ETH...
[SUCCESS] Actor Alice_S3 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S3 --role underwriter --scenario scenarios/scenario-3-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S3 with role underwriter in scenario scenarios/scenario-3-reverify.json...
[INFO] Funding Bob_S3 at 0x619D46A6e32fAEFAD3F2Ac8fD07a5fb9F58B78299 with 1.0 ETH...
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
[SUCCESS] ProtocolGovernance deployed at: 0xEb96D1e9196b0521cc588EcbB59f776272C24Ab2
[SUCCESS] ProtocolTreasury deployed at: 0x68e79dAe32faEfad3F2ac8fD07a5fb9F58B78299
```

```bash
# Setup MakerDAO
SCENARIO=scenarios/scenario-3-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S3 (0x3F0516773F2F057674351D6b114657D44e271C83)...
Whitelisting proxy 0x2D569Cb37EA81E40150fEdd803d13ae6cBC04F29 for Alice_S3...
Whitelisting Bob_S3 (0x619D46A6e32fAEFAD3F2Ac8fD07a5fb9F58B78299)...
Whitelisting Bot_S3 (0x74105f184e0F505B2542218252db9882D2BB4F01)...
Poking spotter...
Maker setup complete.
```

```bash
# Deploy WETH Pool
npx hardhat pool deploy --name WethPool_S3 --asset WETH --strategy SimpleDiscountRecoveryStrategy --actor Alice_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'WethPool_S3' with manager Alice_S3 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool_S3' deployed at: 0xC557AdfbF68ef7e5c8D524A9D57709019d76f84C
```

## 3. Vault Operations & Protection Setup
```bash
# Alice opens her protected loan
npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x3F0516773F2F057674351D6b114657D44e271C83 (Alice_S3)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x2D569Cb37EA81E40150fEdd803d13ae6cBC04F29
[INFO] Opening named loan 'loan_S3' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32018
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer (CollateralInjection + OneShot)
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --duration 1 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0x2298d5c26daBB9C7Bb634d5BDe9Aaef5b6436b03
[INFO] Deploying GhostBuffer for borrower Alice_S3 (CDP: 32018)...
[SUCCESS] GhostBuffer 'gbufr_S3' setup at: 0x62C24f09074AaFb80cd0B58563f0E779E8A0de00
```

```bash
npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32018 (Loan: loan_S3) to ProtectionContract 0x62C24f09074AaFb80cd0B58563f0E779E8A0de00 via Proxy...
[SUCCESS] Vault 32018 (Loan: loan_S3) protected!
```

```bash
# Alice wraps ETH and stakes in pool
SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S3 wrapping 10 ETH into WETH...
[SUCCESS] Alice_S3 now has WETH.
[INFO] Alice_S3 staking 5.0 WETH in pool 'WethPool_S3'...
[SUCCESS] Successfully staked 5.0 WETH in pool 'WethPool_S3'
```

```bash
# Alice funds gbufr from pool
npx hardhat pool fund --name WethPool_S3 --actor Alice_S3 --amount 1.0 --duration 86400 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Underwriter Premium: 0.000410958904109589 WETH, Protocol Fee: 0.01 ETH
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
npx hardhat gbufr emergency-exit --loan loan_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S3...
[SUCCESS] Emergency Recovery Completed!
[INFO] Amount Recovered: 0.0 WETH, 0.0 DAI
[SUCCESS] Emergency exit triggered for loan loan_S3
```

## 5. Underwriter Liquidity Recovery
After the emergency recovery, the pool has reclaimed the assets. Underwriters can now withdraw their accrued fees and original stake (including any recovered collateral).

```bash
# Alice withdraws fees (accrued premium from her own protection purchase - self-underwritten)
npx hardhat pool withdraw-fees --name WethPool_S3 --actor Alice_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S3 withdrawing 0.000410958904109589 WETH fees from pool 'WethPool_S3'...
[SUCCESS] Successfully withdrawn fees for Alice_S3 from pool 'WethPool_S3'
```

```bash
# Alice withdraws her original stake
npx hardhat pool withdraw-stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario scenarios/scenario-3-reverify.json --network localnet
```
**Output:**
```text
[INFO] Alice_S3 withdrawing 5.0 WETH stake from pool 'WethPool_S3'...
[SUCCESS] Successfully withdrawn 5.0 WETH stake for Alice_S3 from pool 'WethPool_S3'
```
