# Scenario 5: Expiry and Recovery (Stressed Vault)

This scenario demonstrates the protocol's behavior when a protection period expires while the underlying vault is in a "stressed" state (low health factor). 

In this case, the `SimpleDiscountRecoveryStrategy` prioritizes **collateral reclamation** to bring the vault to a safe floor (1.05 HF) before attempting to reclaim debt, ensuring the rescue capital can be recovered even if the vault is too risky for standard debt adjustments.

## Prerequisites
- Local Hardhat node running (`npm run localnet:prepare`)
- Compiled contracts (`npx hardhat compile`)

## Step 1: Initialize Actors and System
```bash
npx hardhat actor create --name Alice_S5 --role borrower --funding 100 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat actor create --name Bob_S5 --role underwriter --funding 100 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat actor create --name Bot_S5 --role bot --funding 10 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr init --basefee 0.01 --scenario scenarios/scenario-5-expiry.json --network localnet
```

## Step 2: Setup Underwriter Liquidity
Bob provides DAI liquidity to a pool that Alice will use.
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat loan open --name bob_liquidity_S5 --actor Bob_S5 --eth 10 --dai 15000 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat pool deploy --name DaiPool_S5 --actor Bob_S5 --asset DAI --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat pool stake --name DaiPool_S5 --amount 8000 --actor Bob_S5 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-5-expiry.json --network localnet
```

## Step 3: Alice Opens Loan and Links Protection
Alice requests a 2,500 DAI buffer for 1 day.
```bash
npx hardhat loan open --name loan_S5 --actor Alice_S5 --eth 10 --dai 10000 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr setup --name gbufr_S5 --loan loan_S5 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr link --loan loan_S5 --gbufr gbufr_S5 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr fund --loan loan_S5 --pool DaiPool_S5 --amount 2500 --duration 1 --scenario scenarios/scenario-5-expiry.json --network localnet
```

## Step 4: Market Stress and Protection Activation
Price crashes to $1100. Bot triggers protection to rescue the vault.
```bash
npx hardhat oracle update --price 1100 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr execute --loan loan_S5 --actor Bot_S5 --scenario scenarios/scenario-5-expiry.json --network localnet
```
**Output Highlights:**
```
[INFO] >>> INJECTED: 2500.0 DAI into Vault
[SUCCESS] Rescued: 0.7586 -> 1.0114
```

## Step 5: Expiry and Emergency Recovery
Time passes (90k seconds), price increases slightly to $1350 but the vault remains stressed. Bot triggers emergency exit.
```bash
npx hardhat oracle forward --seconds 90000 --network localnet
npx hardhat oracle update --price 1350 --scenario scenarios/scenario-5-expiry.json --network localnet
npx hardhat gbufr emergency-exit --loan loan_S5 --strategy SimpleDiscountRecoveryStrategy --actor Bot_S5 --scenario scenarios/scenario-5-expiry.json --network localnet
```
**Output:**
```
[INFO] Triggering emergency exit for loan loan_S5 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S5
```

## Step 6: Verify Results
Introspect the vault state and pool balances.
```bash
npx hardhat loan introspect --loan loan_S5 --scenario scenarios/scenario-5-expiry.json --network localnet
```
**Vault Final State:**
- **Collateral**: 8.4583 ETH (1.5417 ETH reclaimed by protocol)
- **Debt**: 7500.00 DAI (The 2500 DAI rescue capital was converted to collateral debt)
- **Health Factor**: 1.0500 (Vault stabilized at safety floor)

**Pool Final State:**
- **DAI balance**: 5501.02 DAI (Initial stake - rescue capital + premium)
- **WETH balance**: 1.5339 WETH (Recovered collateral minus bot fee)

**Bot Reward:**
- Received ~0.0077 ETH equivalent (0.5% of recovered collateral).
