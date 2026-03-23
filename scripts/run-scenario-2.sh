#!/bin/bash
set -e

# Reproducibility Guide: Scenario 2 (Dynamic Repay)
TIMESTAMP=$(date +%s)
SCEN="scenarios/run-scenario-2-${TIMESTAMP}.json"
echo "Using scenario file: $SCEN"

cp scenarios/test-cli-flow.json $SCEN

echo "## 1. Actor Preparation"
npx hardhat actor create --name Alice_S2 --role borrower --scenario $SCEN
npx hardhat actor create --name Bob_S2 --role underwriter --scenario $SCEN

echo "## 2. Funding & System Setup"
SCENARIO=$SCEN ACTOR=Alice_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=$SCEN ACTOR=Bob_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
npx hardhat gbufr init --scenario $SCEN --network localnet
SCENARIO=$SCEN npx hardhat run scripts/setup-maker.ts --network localnet
npx hardhat pool deploy --name DaiPool_S2 --asset DAI --strategy SimpleDiscountRecoveryStrategy --actor Alice_S2 --scenario $SCEN --network localnet

echo "## 3. Vault Operations & Protection Setup"
npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario $SCEN --network localnet
npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario $SCEN --network localnet

npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCEN --network localnet
npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario $SCEN --network localnet
npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario $SCEN --v --network localnet

npx hardhat pool stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario $SCEN --network localnet
npx hardhat pool fund --name DaiPool_S2 --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr gbufr_S2 --scenario $SCEN --network localnet

echo "## 4. Stress, Expiry & Recovery"
npx hardhat oracle update --price 1050 --scenario $SCEN --network localnet
npx hardhat gbufr introspect --loan loan_S2 --scenario $SCEN --network localnet
npx hardhat gbufr execute --loan loan_S2 --scenario $SCEN --v --network localnet
npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S2 --scenario $SCEN --v --network localnet
npx hardhat pool withdraw-fees --name DaiPool_S2 --actor Bob_S2 --scenario $SCEN --network localnet
npx hardhat pool withdraw-stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario $SCEN --network localnet

echo "Scenario 2 Execution Complete"
