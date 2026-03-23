#!/bin/bash
set -e

SCENARIO="scenarios/scenario-3-reverify.json"
NETWORK="localnet"

echo "--- 1. Reset Scenario ---"
cp scenarios/scenario-3-refined.json $SCENARIO
# Fix system addresses to match localnet state
sed -i '' 's/0x0009576547259Dcb11E8BD5932031bEB0A02Dc08/0xE72DCE90B3215A2ae03D72510A44988b053cDa7b/g' $SCENARIO
sed -i '' 's/0x777293d387133FF9F7d22A42190385fB6F15047e/0x0F560bc9c8e670EEbb83A59b97a138aF4f18e632/g' $SCENARIO

echo "--- 2. Setup and Fund ---"
# Fund Alice to ensure she has enough ETH
SCENARIO=$SCENARIO ACTOR=Alice_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK
SCENARIO=$SCENARIO ACTOR=Bob_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK

# Setup Maker (whitelisting and poking)
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

# Deploy Strategy & Pool
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCENARIO --network $NETWORK
npx hardhat pool deploy --name WethPool_S3 --asset WETH --strategy SimpleDiscountRecoveryStrategy --actor Alice_S3 --scenario $SCENARIO --network $NETWORK

# Generate random suffix
SUFFIX=$RANDOM
LOAN_NAME="loan_S3_$SUFFIX"
GBUFR_NAME="gbufr_S3_$SUFFIX"

# Alice opens her protected loan
npx hardhat loan open --name $LOAN_NAME --actor Alice_S3 --eth 10 --dai 10000 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr setup --name $GBUFR_NAME --loan $LOAN_NAME --mechanism CollateralInjection --strategy OneShot --duration 1 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr link --loan $LOAN_NAME --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

# Alice wraps 10 ETH to stake (Alice is manager and underwriter here for simplicity)
SCENARIO=$SCENARIO ACTOR=Alice_S3 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network $NETWORK
npx hardhat pool stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario $SCENARIO --network $NETWORK

# Alice funds gbufr from pool
npx hardhat pool fund --name WethPool_S3 --actor Alice_S3 --amount 1.0 --duration 86400 --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

echo "--- 3. Stress and Expiry ---"
# Re-poke spotter
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

npx hardhat oracle update --price 1050 --scenario $SCENARIO --network $NETWORK 

# OneShot executes on fund or execute
npx hardhat gbufr execute --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat oracle forward --seconds 86401 --network $NETWORK

echo "--- 4. Emergency Exit ---"
npx hardhat gbufr emergency-exit --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-fees --name WethPool_S3 --actor Alice_S3 --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario $SCENARIO --network $NETWORK

echo "--- 5. Introspection ---"
npx hardhat gbufr introspect --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
