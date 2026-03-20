#!/bin/bash
set -e

# Reproducibility Guide: Scenario 4 (OneShot Repay)
TIMESTAMP=$(date +%s)
SCEN="scenarios/run-scenario-4-${TIMESTAMP}.json"
echo "Using scenario file: $SCEN"

cp scenarios/test-cli-flow.json $SCEN

echo "## 1. Actor Preparation"
npx hardhat actor create --name Alice_S4 --role borrower --scenario $SCEN
npx hardhat actor create --name Bob_S4 --role underwriter --scenario $SCEN

echo "## 2. Funding & System Setup"
SCENARIO=$SCEN ACTOR=Alice_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=$SCEN ACTOR=Bob_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
npx hardhat gbufr init --scenario $SCEN --network localnet
SCENARIO=$SCEN npx hardhat run scripts/setup-maker.ts --network localnet
npx hardhat pool deploy --name DaiPool_S4 --asset DAI --actor Alice_S4 --scenario $SCEN --network localnet

echo "## 3. Vault Operations & Protection Setup"
npx hardhat loan open --name bob_liquidity --actor Bob_S4 --eth 20 --dai 30000 --scenario $SCEN --network localnet
npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario $SCEN --network localnet

npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCEN --network localnet
npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario $SCEN --network localnet
npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario $SCEN --v --network localnet

npx hardhat pool stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario $SCEN --network localnet
npx hardhat pool fund --name DaiPool_S4 --actor Alice_S4 --amount 2500.0 --duration 86400 --gbufr gbufr_S4 --scenario $SCEN --network localnet

echo "## 4. Stress, Expiry & Recovery"
npx hardhat oracle update --price 1050 --scenario $SCEN --network localnet
npx hardhat gbufr introspect --loan loan_S4 --scenario $SCEN --network localnet
npx hardhat gbufr execute --loan loan_S4 --scenario $SCEN --v --network localnet
npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S4 --strategy SimpleDiscountRecoveryStrategy --scenario $SCEN --v --network localnet

echo "Scenario 4 Execution Complete"
