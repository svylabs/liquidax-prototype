#!/bin/bash
set -e

SCENARIO="scenarios/scenario-1-reverify.json"
NETWORK="localnet"

echo "--- 1. Reset Scenario ---"
cp scenarios/scenario-1-refined.json $SCENARIO

echo "--- 2. Setup and Fund ---"
# Fund Alice & Bob to ensure they have enough ETH
SCENARIO=$SCENARIO ACTOR=Alice_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK
SCENARIO=$SCENARIO ACTOR=Bob_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK

# Setup Maker (whitelisting and poking)
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

# Deploy Strategy & Pool
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCENARIO --network $NETWORK
npx hardhat pool deploy --name WethPool_S1 --asset WETH --strategy SimpleDiscountRecoveryStrategy --actor Alice_S1 --scenario $SCENARIO --network $NETWORK

# Generate random suffix
SUFFIX=$RANDOM
LOAN_NAME="loan_S1_$SUFFIX"
GBUFR_NAME="gbufr_S1_$SUFFIX"

# Open a fresh loan for a clean test
npx hardhat loan open --name $LOAN_NAME --actor Alice_S1 --eth 10 --dai 10000 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr setup --name $GBUFR_NAME --loan $LOAN_NAME --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr link --loan $LOAN_NAME --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

# Wrap ETH for Alice (to pay premium in WETH) and Bob (to stake in pool)
SCENARIO=$SCENARIO ACTOR=Alice_S1 AMOUNT=5 npx hardhat run scripts/wrap-eth.ts --network $NETWORK
SCENARIO=$SCENARIO ACTOR=Bob_S1 AMOUNT=20 npx hardhat run scripts/wrap-eth.ts --network $NETWORK

# Bob stakes 15 WETH into the pool
npx hardhat pool stake --name WethPool_S1 --actor Bob_S1 --amount 15 --scenario $SCENARIO --network $NETWORK

# Use pool fund (WethPool_S1 exists in refined scenario)
# Amount is in WETH now, so 1.0 WETH buffer
npx hardhat pool fund --name WethPool_S1 --actor Alice_S1 --amount 1.0 --duration 86400 --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

echo "--- 3. Stress and Expiry ---"
# Price is currently ~1500 (10 ETH * 1500 = 15000 / 10000 = 1.5 HF)
npx hardhat oracle update --price 1050 --scenario $SCENARIO --network $NETWORK 
# 10 ETH * 1050 = 10500 / 10000 = 1.05 HF (STRESSED, < 1.1)

npx hardhat gbufr execute --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat oracle forward --seconds 86401 --network $NETWORK

echo "--- 4. Emergency Exit ---"
npx hardhat gbufr emergency-exit --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-fees --name WethPool_S1 --actor Bob_S1 --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-stake --name WethPool_S1 --actor Bob_S1 --amount 15 --scenario $SCENARIO --network $NETWORK

echo "--- 5. Introspection ---"
npx hardhat gbufr introspect --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
