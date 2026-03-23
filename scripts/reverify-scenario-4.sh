#!/bin/bash
set -e

SCENARIO="scenarios/scenario-4-reverify.json"
NETWORK="localnet"

echo "--- 1. Reset Scenario ---"
cp scenarios/scenario-4-refined.json $SCENARIO
# Fix system addresses to match localnet state
sed -i '' 's/0x56E6200931d9CA3a22af86D8BDB75Eace1255f3c/0xE72DCE90B3215A2ae03D72510A44988b053cDa7b/g' $SCENARIO
sed -i '' 's/0xD82dd59E250A783aC93E974e7b1A7dfdAEa2fd62/0x0F560bc9c8e670EEbb83A59b97a138aF4f18e632/g' $SCENARIO

echo "--- 2. Setup and Fund ---"
# Fund Alice and Bob
SCENARIO=$SCENARIO ACTOR=Alice_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK
SCENARIO=$SCENARIO ACTOR=Bob_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK

# Setup Maker (whitelisting and poking)
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

# Deploy Strategy & Pool
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCENARIO --network $NETWORK
npx hardhat pool deploy --name DaiPool_S4 --asset DAI --strategy SimpleDiscountRecoveryStrategy --actor Alice_S4 --scenario $SCENARIO --network $NETWORK

# Generate random suffix
SUFFIX=$RANDOM
LOAN_NAME="loan_S4_$SUFFIX"
GBUFR_NAME="gbufr_S4_$SUFFIX"
BOB_LOAN="bob_loan_S4_$SUFFIX"

# Bob opens a loan to get DAI for staking
npx hardhat loan open --name $BOB_LOAN --actor Bob_S4 --eth 20 --dai 30000 --scenario $SCENARIO --network $NETWORK

# Alice opens her protected loan
npx hardhat loan open --name $LOAN_NAME --actor Alice_S4 --eth 10 --dai 10000 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr setup --name $GBUFR_NAME --loan $LOAN_NAME --mechanism RepayDebt --strategy OneShot --duration 1 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr link --loan $LOAN_NAME --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

# Bob stakes 20000 DAI into the pool
npx hardhat pool stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario $SCENARIO --network $NETWORK

# Alice funds gbufr from pool
npx hardhat pool fund --name DaiPool_S4 --actor Alice_S4 --amount 2500.0 --duration 86400 --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

echo "--- 3. Stress and Expiry ---"
# Re-poke spotter
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

npx hardhat oracle update --price 1050 --scenario $SCENARIO --network $NETWORK 

npx hardhat gbufr execute --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat oracle forward --seconds 86401 --network $NETWORK

echo "--- 4. Emergency Exit ---"
npx hardhat gbufr emergency-exit --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-fees --name DaiPool_S4 --actor Bob_S4 --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario $SCENARIO --network $NETWORK

echo "--- 5. Introspection ---"
npx hardhat gbufr introspect --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
