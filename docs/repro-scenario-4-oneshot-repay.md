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
[INFO] Funding Alice_S4 at 0xA20C34870Ba1382A604e9e18B0bab3c812D04a13 with 1.0 ETH...
[SUCCESS] Actor Alice_S4 created and funded!
```

```bash
# Create Bob (Underwriter)
npx hardhat actor create --name Bob_S4 --role underwriter --scenario scenarios/scenario-4-reverify.json
```
**Output:**
```text
[INFO] Creating actor Bob_S4 with role underwriter in scenario scenarios/scenario-4-reverify.json...
[INFO] Funding Bob_S4 at 0x9BBeED34EcF593C261a4f4A0963787630A6b9EeE with 1.0 ETH...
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
[SUCCESS] ProtocolGovernance deployed at: 0xEb96D1e9196b0521cc588EcbB59f776272C24Ab2
[SUCCESS] ProtocolTreasury deployed at: 0x9BBeED34EcF593C261a4f4A0963787630A6b9EeE
```

```bash
# Setup MakerDAO
SCENARIO=scenarios/scenario-4-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```
**Output:**
```text
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S4 (0xA20C34870Ba1382A604e9e18B0bab3c812D04a13)...
Whitelisting proxy 0xafffC0074821EA27A8c0dDAe31987A53cA9c27d4 for Alice_S4...
Whitelisting Bob_S4 (0x9BBeED34EcF593C261a4f4A0963787630A6b9EeE)...
Whitelisting Bot_S4 (0xC557AdfbF68ef7e5c8D524A9D57709019d76f84C)...
Poking spotter...
Maker setup complete.
```

```bash
# Deploy DAI Pool
npx hardhat pool deploy --name DaiPool_S4 --asset DAI --strategy SimpleDiscountRecoveryStrategy --actor Alice_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'DaiPool_S4' with manager Alice_S4 for asset DAI...
[SUCCESS] InstantUnderwriterPool 'DaiPool_S4' deployed at: 0xAc8ceD9842f6F2dB737976BF919939e6a0E06574
```

## 3. Vault Operations & Protection Setup
```bash
# Bob opens a loan to get DAI for staking
npx hardhat loan open --name bob_liquidity --actor Bob_S4 --eth 20 --dai 30000 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Opening named loan 'bob_liquidity' depositing 20 ETH and borrowing 30000 DAI...
[INFO] Captured CDP ID: 32019
[SUCCESS] New DAI Balance: 30000.0 DAI
```

```bash
# Alice opens her protected loan
npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0xA20C34870Ba1382A604e9e18B0bab3c812D04a13 (Alice_S4)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xafffC0074821EA27A8c0dDAe31987A53cA9c27d4
[INFO] Opening named loan 'loan_S4' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32020
[SUCCESS] New DAI Balance: 10000.0 DAI
```

```bash
# Deploy Strategy & Setup GhostBuffer (RepayDebt + OneShot)
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0xl8Cfa1a751B29803e9dd39f860f9Fbe0330bA1c5
[INFO] Deploying GhostBuffer for borrower Alice_S4 (CDP: 32020)...
[SUCCESS] GhostBuffer 'gbufr_S4' setup at: 0x341804B0b998C95974A6966068324E75B833d7Fd
```

```bash
npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Transferring Vault 32020 (Loan: loan_S4) to ProtectionContract 0x341804B0b998C95974A6966068324E75B833d7Fd via Proxy...
[SUCCESS] Vault 32020 (Loan: loan_S4) protected!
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
[INFO] Underwriter Premium: 1.027397260273972602 DAI, Protocol Fee: 0.01 ETH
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
npx hardhat gbufr emergency-exit --loan loan_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S4 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency Recovery Completed!
[INFO] Amount Recovered: 0.0 WETH, 0.0 DAI
[SUCCESS] Emergency exit triggered for loan loan_S4
```

## 5. Optional: Verifying Accounting Logic (Recovery Pivot)
If the price is too low ($1050), there is no surplus to recover safely. To verify the accounting logic works, raise the price to create a surplus:

```bash
# Raise price to $1300
npx hardhat oracle update --price 1300 --scenario scenarios/scenario-4-reverify.json --network localnet

# Re-run recovery
npx hardhat gbufr emergency-exit --loan loan_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```

**Output:**
```text
[INFO] Triggering emergency exit for loan loan_S4 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency Recovery Completed!
[INFO] Amount Recovered: 1.216346153846153847 WETH, 0.0 DAI
[SUCCESS] Emergency exit triggered for loan loan_S4
```

## 6. Underwriter Liquidity Recovery
After the emergency recovery, the pool has reclaimed the assets. Underwriters can now withdraw their accrued fees and original stake (including any recovered collateral).

```bash
# Bob withdraws fees (accrued premium from Alice's protection purchase)
npx hardhat pool withdraw-fees --name DaiPool_S4 --actor Bob_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S4 withdrawing 1.027397260273972602 DAI fees from pool 'DaiPool_S4'...
[SUCCESS] Successfully withdrawn fees for Bob_S4 from pool 'DaiPool_S4'
```

```bash
# Bob withdraws his original stake
npx hardhat pool withdraw-stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario scenarios/scenario-4-reverify.json --network localnet
```
**Output:**
```text
[INFO] Bob_S4 withdrawing 20000 DAI stake from pool 'DaiPool_S4'...
[SUCCESS] Successfully withdrawn 20000 DAI stake for Bob_S4 from pool 'DaiPool_S4'
```
