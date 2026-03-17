import { ethers } from "hardhat";
import { execSync } from "child_process";

function run(cmd: string) {
    console.log(`> ${cmd}`);
    try {
        const out = execSync(cmd, { stdio: "inherit" });
    } catch (e) {
        console.error("Command failed");
        process.exit(1);
    }
}

async function main() {
    const scenario = "scenarios/scenario-1-reverify.json";
    const network = "localnet";
    const loanName = "loan_S1_v16";
    const poolName = "WethPool_S1_v16";
    const gbufrName = "gbufr_S1_v16";

    console.log("--- RESETTING SCENARIO ---");
    run(`cp scenarios/scenario-1-refined.json ${scenario}`);
    run(`npx hardhat gbufr init --scenario ${scenario} --network ${network}`);
    run(`SCENARIO=${scenario} npx hardhat run scripts/fund-eth.ts --network ${network}`);
    run(`SCENARIO=${scenario} npx hardhat run scripts/setup-maker.ts --network ${network}`);
    run(`SCENARIO=${scenario} npx hardhat run scripts/fund-weth.ts --network ${network}`);

    console.log("--- DEPLOYING POOL AND STRATEGY ---");
    run(`npx hardhat pool deploy --name ${poolName} --asset WETH --actor Alice_S1 --scenario ${scenario} --network ${network}`);
    run(`npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario ${scenario} --network ${network}`);

    console.log("--- SETUP LOAN AND GBUFR ---");
    run(`npx hardhat loan open --name ${loanName} --actor Alice_S1 --eth 10 --dai 10000 --scenario ${scenario} --network ${network}`);
    run(`npx hardhat gbufr setup --name ${gbufrName} --loan ${loanName} --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario ${scenario} --network ${network}`);
    run(`npx hardhat gbufr link --loan ${loanName} --gbufr ${gbufrName} --scenario ${scenario} --network ${network}`);

    console.log("--- FUNDING AND CRASHING ---");
    run(`npx hardhat pool stake --name ${poolName} --actor Bob_S1 --amount 1.0 --scenario ${scenario} --network ${network}`);
    run(`npx hardhat pool fund --name ${poolName} --actor Alice_S1 --amount 0.83 --duration 86400 --gbufr ${gbufrName} --scenario ${scenario} --network ${network}`);
    run(`npx hardhat oracle update --drop 30 --scenario ${scenario} --network ${network}`);
    run(`npx hardhat gbufr execute --loan ${loanName} --scenario ${scenario} --network ${network}`);

    console.log("--- CHECKING STATUS BEFORE FORWARD ---");
    run(`npx hardhat gbufr system-status --scenario ${scenario} --network ${network}`);

    console.log("--- FORWARDING TIME ---");
    run(`npx hardhat oracle forward --seconds 150000 --network ${network}`);

    console.log("--- CHECKING STATUS AFTER FORWARD ---");
    run(`npx hardhat gbufr system-status --scenario ${scenario} --network ${network}`);

    console.log("--- EMERGENCY EXIT ---");
    run(`npx hardhat gbufr emergency-exit --loan ${loanName} --strategy SimpleDiscountRecoveryStrategy --scenario ${scenario} --network ${network}`);

    console.log("--- FINAL STATUS ---");
    run(`npx hardhat gbufr system-status --scenario ${scenario} --network ${network}`);
    run(`npx hardhat gbufr introspect --loan ${loanName} --scenario ${scenario} --network ${network}`);
}

main().catch(console.error);
