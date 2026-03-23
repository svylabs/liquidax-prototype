#!/bin/bash
set -e

# Reproducibility Guide: Scenario 1 (Dynamic Injection)
TIMESTAMP=$(date +%s)
SCEN="scenarios/run-scenario-1-${TIMESTAMP}.json"
echo "Using scenario file: $SCEN"

cp scenarios/test-cli-flow.json $SCEN

echo "## 1. Actor Preparation"
npx hardhat actor create --name Alice_S1 --role borrower --scenario $SCEN
npx hardhat actor create --name Bob_S1 --role underwriter --scenario $SCEN

echo "## 2. Funding & System Setup"
SCENARIO=$SCEN ACTOR=Alice_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
SCENARIO=$SCEN ACTOR=Bob_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
npx hardhat gbufr init --scenario $SCEN --network localnet
SCENARIO=$SCEN npx hardhat run scripts/setup-maker.ts --network localnet
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCEN --network localnet
npx hardhat pool deploy --name WethPool_S1 --asset WETH --strategy SimpleDiscountRecoveryStrategy --actor Alice_S1 --scenario $SCEN --network localnet

echo "## 3. Vault Operations & Protection Setup"
npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario $SCEN --network localnet
npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --pool WethPool_S1 --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario $SCEN --network localnet
npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario $SCEN --v --network localnet

SCENARIO=$SCEN ACTOR=Alice_S1 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool stake --name WethPool_S1 --actor Alice_S1 --amount 5.0 --scenario $SCEN --network localnet

SCENARIO=$SCEN ACTOR=Bob_S1 AMOUNT=20 npx hardhat run scripts/wrap-eth.ts --network localnet
npx hardhat pool stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario $SCEN --network localnet

npx hardhat pool fund --name WethPool_S1 --actor Alice_S1 --amount 1.0 --duration 86400 --gbufr gbufr_S1 --scenario $SCEN --network localnet

echo "## 4. Stress, Expiry & Recovery"
npx hardhat oracle update --price 1800 --scenario $SCEN --network localnet
npx hardhat gbufr introspect --loan loan_S1 --scenario $SCEN --network localnet
npx hardhat gbufr execute --loan loan_S1 --scenario $SCEN --v --network localnet
npx hardhat oracle update --price 1500 --scenario $SCEN --network localnet
npx hardhat gbufr introspect --loan loan_S1 --scenario $SCEN --network localnet
npx hardhat gbufr execute --loan loan_S1 --scenario $SCEN --v --network localnet
npx hardhat oracle forward --seconds 86401 --network localnet
npx hardhat gbufr emergency-exit --loan loan_S1 --scenario $SCEN --v --network localnet
npx hardhat pool withdraw-fees --name WethPool_S1 --actor Bob_S1 --scenario $SCEN --network localnet
npx hardhat pool withdraw-stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario $SCEN --network localnet

echo "Scenario 1 Execution Complete"
