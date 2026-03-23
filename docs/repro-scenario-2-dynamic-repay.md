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
[INFO] Funding Alice_S2 at 0xc0Fa93533Ea6f155eA19c23731b6147b458590e5 with 1.0 ETH...
[SUCCESS] Actor Alice_S2 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S2 --role underwriter --scenario scenarios/scenario-2-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S2 with role underwriter in scenario scenarios/scenario-2-reverify.json...
[INFO] Funding Bob_S2 at 0xfFD89CD4cA0e083f25E1bFFc2fb480e251Cc2208 with 1.0 ETH...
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
[SUCCESS] ProtocolTreasury deployed at: 0xfFD89CD4cA0e083f25E1bFFc2fb480e251Cc2208
```

```bash
# Setup MakerDAO
SCENARIO=scenarios/scenario-2-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S2 (0xc0Fa93533Ea6f155eA19c23731b6147b458590e5)...
Whitelisting proxy 0xE59FF6A48a090eFAbB30F2d8104105E8596F21Ea for Alice_S2...
Whitelisting Bob_S2 (0xfFD89CD4cA0e083f25E1bFFc2fb480e251Cc2208)...
Whitelisting Bot_S2 (0x777293d387133FF9F7d22A42190385fB6F15047e)...
Poking spotter...
Maker setup complete.
```

```bash
# Deploy DAI Pool
npx hardhat pool deploy --name DaiPool_S2 --asset DAI --strategy SimpleDiscountRecoveryStrategy --actor Alice_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'DaiPool_S2' with manager Alice_S2 for asset DAI...
[SUCCESS] InstantUnderwriterPool 'DaiPool_S2' deployed at: 0x48e456b793d1e86e308f2698a5fa10e565d2617cdfe919715da2fdfcc69f226b
```

## 3. Vault Operations & Protection Setup
```bash
# Bob opens a loan to get DAI for staking
npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'bob_liquidity' depositing 20 ETH and borrowing 30000 DAI...
[INFO] Captured CDP ID: 32016
[SUCCESS] New DAI Balance: 30000.0 DAI
```

```bash
# Alice opens her protected loan
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0xc0Fa93533Ea6f155eA19c23731b6147b458590e5 (Alice_S2)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xE59FF6A48a090eFAbB30F2d8104105E8596F21Ea
[INFO] Opening named loan 'loan_S2' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32017
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0x1578E659cA3dB0568141E28b39866Bd291bf0626
[INFO] Deploying GhostBuffer for borrower Alice_S2 (CDP: 32017)...
[SUCCESS] GhostBuffer 'gbufr_S2' setup at: 0xec02e0a135409f7Bc1718fA52925B02B0884aE6C
```

```bash
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32017 (Loan: loan_S2) to ProtectionContract 0xec02e0a135409f7Bc1718fA52925B02B0884aE6C via Proxy...
[SUCCESS] Vault 32017 (Loan: loan_S2) protected!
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
[INFO] Underwriter Premium: 0.821917808219178082 DAI, Protocol Fee: 0.01 ETH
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
npx hardhat gbufr emergency-exit --loan loan_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S2...
[SUCCESS] Emergency Recovery Completed!
[INFO] Amount Recovered: 0.0 WETH, 0.0 DAI
[SUCCESS] Emergency exit triggered for loan loan_S2
```

## 5. Underwriter Liquidity Recovery
After the emergency recovery, the pool has reclaimed the assets. Underwriters can now withdraw their accrued fees and original stake (including any recovered collateral).

```bash
# Bob withdraws fees (accrued premium from Alice's protection purchase)
npx hardhat pool withdraw-fees --name DaiPool_S2 --actor Bob_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S2 withdrawing 0.821917808219178082 DAI fees from pool 'DaiPool_S2'...
[SUCCESS] Successfully withdrawn fees for Bob_S2 from pool 'DaiPool_S2'
```

```bash
# Bob withdraws his original stake
npx hardhat pool withdraw-stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario scenarios/scenario-2-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S2 withdrawing 20000 DAI stake from pool 'DaiPool_S2'...
[SUCCESS] Successfully withdrawn 20000 DAI stake for Bob_S2 from pool 'DaiPool_S2'
```
