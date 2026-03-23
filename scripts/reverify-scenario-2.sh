#!/bin/bash
set -e

SCENARIO="scenarios/scenario-2-reverify.json"
NETWORK="localnet"

echo "--- 1. Reset Scenario ---"
cp scenarios/scenario-2-refined.json $SCENARIO
# Fix system addresses to match localnet state
sed -i '' 's/0x0EeCE51312246715193CEAA4E693F4734e893F70/0xE72DCE90B3215A2ae03D72510A44988b053cDa7b/g' $SCENARIO
sed -i '' 's/0xc63C3EA966E0E6a1F8C45f638D0447da06A9F287/0x0F560bc9c8e670EEbb83A59b97a138aF4f18e632/g' $SCENARIO

echo "--- 2. Setup and Fund ---"
# Fund Alice and Bob to ensure they have enough ETH
SCENARIO=$SCENARIO ACTOR=Alice_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK
SCENARIO=$SCENARIO ACTOR=Bob_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network $NETWORK

# Setup Maker (whitelisting and poking)
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

# Deploy Strategy & Pool
npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario $SCENARIO --network $NETWORK
npx hardhat pool deploy --name DaiPool_S2 --asset DAI --strategy SimpleDiscountRecoveryStrategy --actor Alice_S2 --scenario $SCENARIO --network $NETWORK

# Generate random suffix
SUFFIX=$RANDOM
LOAN_NAME="loan_S2_$SUFFIX"
GBUFR_NAME="gbufr_S2_$SUFFIX"
BOB_LOAN="bob_loan_S2_$SUFFIX"

# Bob opens a loan to get DAI for staking
npx hardhat loan open --name $BOB_LOAN --actor Bob_S2 --eth 20 --dai 30000 --scenario $SCENARIO --network $NETWORK

# Alice opens her protected loan
npx hardhat loan open --name $LOAN_NAME --actor Alice_S2 --eth 10 --dai 10000 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr setup --name $GBUFR_NAME --loan $LOAN_NAME --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario $SCENARIO --network $NETWORK
npx hardhat gbufr link --loan $LOAN_NAME --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

# Bob stakes 20000 DAI into the pool
npx hardhat pool stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario $SCENARIO --network $NETWORK

# Alice purchases protection from the pool (paying premium in WETH - wait, pool is DAI, premium might be DAI)
# Usually premium is in the pool asset.
# Let's check pool asset. In scenario 2 it's DAI.
# So Alice needs DAI for premium. She already has 10000 DAI from her loan.

# Alice funds gbufr from pool
npx hardhat pool fund --name DaiPool_S2 --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr $GBUFR_NAME --scenario $SCENARIO --network $NETWORK

echo "--- 3. Stress and Expiry ---"
# Price is currently ~3137 (10 ETH * 3137 = 31370 / 10000 = 3.1 HF)
# Re-poke spotter to be sure
SCENARIO=$SCENARIO npx hardhat run scripts/setup-maker.ts --network $NETWORK

npx hardhat oracle update --price 1050 --scenario $SCENARIO --network $NETWORK 
# 10 ETH * 1050 = 10500 / 10000 = 1.05 HF (STRESSED)

npx hardhat gbufr execute --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat oracle forward --seconds 86401 --network $NETWORK

echo "--- 4. Emergency Exit ---"
npx hardhat gbufr emergency-exit --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-fees --name DaiPool_S2 --actor Bob_S2 --scenario $SCENARIO --network $NETWORK
npx hardhat pool withdraw-stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario $SCENARIO --network $NETWORK

echo "--- 5. Introspection ---"
npx hardhat gbufr introspect --loan $LOAN_NAME --scenario $SCENARIO --network $NETWORK
