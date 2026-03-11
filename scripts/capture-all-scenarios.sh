#!/bin/bash
# capture-all-scenarios.sh

LOG="docs/VERIFICATION_LOG.md"
echo "# Full Verification Log" > $LOG
echo "Generated on $(date)" >> $LOG

run_step() {
    local cmd=$1
    echo "## Step: $cmd" >> $LOG
    echo "\`\`\`text" >> $LOG
    eval "$cmd" 2>&1 | tee -a $LOG
    echo "\`\`\`" >> $LOG
    echo "" >> $LOG
}

# Scenario 1
echo "# Scenario 1" >> $LOG
run_step "cp scenarios/test-cli-flow.json scenarios/scenario-1-reverify.json"
run_step "npx hardhat actor create --name Alice_S1 --role borrower --scenario scenarios/scenario-1-reverify.json"
run_step "npx hardhat actor create --name Bob_S1 --role underwriter --scenario scenarios/scenario-1-reverify.json"
# Continue with funding and setup (Wait, fund-actor expects Alice_S1 to be at the address from refined, but create generates random)
# Actually, npx hardhat actor create funds it with 1.0 ETH. I need more for vault operations.
run_step "SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "SCENARIO=scenarios/scenario-1-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet"
run_step "npx hardhat pool deploy --name WethPool_S1 --asset WETH --actor Alice_S1 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=20 npx hardhat run scripts/wrap-eth.ts --network localnet"
run_step "npx hardhat pool stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=5 npx hardhat run scripts/wrap-eth.ts --network localnet"
run_step "npx hardhat pool fund --name WethPool_S1 --actor Alice_S1 --amount 1.0 --duration 86400 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat oracle update --price 1050 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat gbufr execute --loan loan_S1 --scenario scenarios/scenario-1-reverify.json --network localnet"
run_step "npx hardhat oracle forward --seconds 86401 --network localnet"
run_step "npx hardhat gbufr emergency-exit --loan loan_S1 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet"

# Scenario 2
echo "# Scenario 2" >> $LOG
run_step "cp scenarios/test-cli-flow.json scenarios/scenario-2-reverify.json"
run_step "npx hardhat actor create --name Alice_S2 --role borrower --scenario scenarios/scenario-2-reverify.json"
run_step "npx hardhat actor create --name Bob_S2 --role underwriter --scenario scenarios/scenario-2-reverify.json"
# We need to set the system addresses because test-cli-flow has them empty
# Actually, setup-maker.ts usually populates them. But wait, I have specific hardcoded addresses in some scripts?
# Let's check setup-maker.ts to see if it populates governance/treasury.
run_step "SCENARIO=scenarios/scenario-2-reverify.json ACTOR=Alice_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "SCENARIO=scenarios/scenario-2-reverify.json ACTOR=Bob_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "SCENARIO=scenarios/scenario-2-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet"
# Wait, setup-maker.ts doesn't deploy Gov/Treasury. It just whitelists.
# The Protocol Architecture (Gov/Treasury) must be deployed first.
# I'll add a step to deploy protocol if missing.
run_step "npx hardhat gbufr init --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat pool deploy --name DaiPool_S2 --asset DAI --actor Alice_S2 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat pool stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat pool fund --name DaiPool_S2 --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat oracle update --price 1050 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat gbufr execute --loan loan_S2 --scenario scenarios/scenario-2-reverify.json --network localnet"
run_step "npx hardhat oracle forward --seconds 86401 --network localnet"
run_step "npx hardhat gbufr emergency-exit --loan loan_S2 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet"

# Scenario 3
echo "# Scenario 3" >> $LOG
run_step "cp scenarios/test-cli-flow.json scenarios/scenario-3-reverify.json"
run_step "npx hardhat actor create --name Alice_S3 --role borrower --scenario scenarios/scenario-3-reverify.json"
run_step "npx hardhat actor create --name Bob_S3 --role underwriter --scenario scenarios/scenario-3-reverify.json"
run_step "SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Bob_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "npx hardhat gbufr init --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "SCENARIO=scenarios/scenario-3-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet"
run_step "npx hardhat pool deploy --name WethPool_S3 --asset WETH --actor Alice_S3 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --duration 1 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network localnet"
run_step "npx hardhat pool stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat pool fund --name WethPool_S3 --actor Alice_S3 --amount 1.0 --duration 86400 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat oracle update --price 1050 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat gbufr execute --loan loan_S3 --scenario scenarios/scenario-3-reverify.json --network localnet"
run_step "npx hardhat oracle forward --seconds 86401 --network localnet"
run_step "npx hardhat gbufr emergency-exit --loan loan_S3 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet"

# Scenario 4
echo "# Scenario 4" >> $LOG
run_step "cp scenarios/test-cli-flow.json scenarios/scenario-4-reverify.json"
run_step "npx hardhat actor create --name Alice_S4 --role borrower --scenario scenarios/scenario-4-reverify.json"
run_step "npx hardhat actor create --name Bob_S4 --role underwriter --scenario scenarios/scenario-4-reverify.json"
run_step "SCENARIO=scenarios/scenario-4-reverify.json ACTOR=Alice_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "SCENARIO=scenarios/scenario-4-reverify.json ACTOR=Bob_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet"
run_step "npx hardhat gbufr init --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "SCENARIO=scenarios/scenario-4-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet"
run_step "npx hardhat pool deploy --name DaiPool_S4 --asset DAI --actor Alice_S4 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat loan open --name bob_liquidity_S4 --actor Bob_S4 --eth 20 --dai 30000 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat pool stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat pool fund --name DaiPool_S4 --actor Alice_S4 --amount 2500.0 --duration 86400 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat oracle update --price 1050 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat gbufr execute --loan loan_S4 --scenario scenarios/scenario-4-reverify.json --network localnet"
run_step "npx hardhat oracle forward --seconds 86401 --network localnet"
run_step "npx hardhat gbufr emergency-exit --loan loan_S4 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet"
