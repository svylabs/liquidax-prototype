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
    const isVerbose = process.env.VERBOSE === "true";
    const vFlag = isVerbose ? " --verbose" : "";
    const vShort = isVerbose ? " --v" : "";

    const scenario = "scenarios/scenario-2-run.json";
    const network = "localnet";
    const loanName = "loan_S2";
    const poolName = "DaiPool_S2";
    const gbufrName = "gbufr_S2";

    console.log("--- RESETTING SCENARIO ---");
    run(`cp scenarios/scenario-1-refined.json ${scenario}`); // Using refined as template
    run(`npx hardhat gbufr init --scenario ${scenario} --network ${network}${vFlag}`);

    console.log("## 1. Actor Preparation");
    run(`npx hardhat actor create --name Alice_S2 --role borrower --scenario ${scenario}`);
    run(`npx hardhat actor create --name Bob_S2 --role underwriter --scenario ${scenario}`);

    console.log("## 2. Funding & System Setup");
    run(`SCENARIO=${scenario} npx hardhat run scripts/fund-eth.ts --network ${network}`);
    run(`SCENARIO=${scenario} npx hardhat run scripts/setup-maker.ts --network ${network}`);

    console.log("--- DEPLOYING POOL AND STRATEGY ---");
    run(`npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario ${scenario} --network ${network}${vFlag}`);
    run(`npx hardhat pool deploy --name ${poolName} --asset DAI --strategy SimpleDiscountRecoveryStrategy --actor Alice_S2 --scenario ${scenario} --network ${network}${vFlag}`);

    console.log("--- SETUP LOAN AND GBUFR ---");
    // Bob opens a loan just to generate DAI liquidity for the system
    run(`npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario ${scenario} --network ${network}${vFlag}`);
    // Alice opens the target loan
    run(`npx hardhat loan open --name ${loanName} --actor Alice_S2 --eth 10 --dai 10000 --scenario ${scenario} --network ${network}${vFlag}`);

    run(`npx hardhat gbufr setup --name ${gbufrName} --loan ${loanName} --pool ${poolName} --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario ${scenario} --network ${network}${vFlag}`);
    run(`npx hardhat gbufr link --loan ${loanName} --gbufr ${gbufrName} --scenario ${scenario} --network ${network}${vFlag}`);

    console.log("--- FUNDING AND CRASHING ---");
    run(`npx hardhat pool stake --name ${poolName} --actor Bob_S2 --amount 20000 --scenario ${scenario} --network ${network}${vFlag}`);
    run(`npx hardhat pool fund --name ${poolName} --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr ${gbufrName} --scenario ${scenario} --network ${network}${vFlag}`);

    run(`npx hardhat oracle update --price 1050 --scenario ${scenario} --network ${network}${vFlag}`);

    console.log("--- CHECKING STATUS BEFORE EXECUTE ---");
    run(`npx hardhat gbufr introspect --loan ${loanName} --scenario ${scenario} --network ${network}${vFlag}`);

    run(`npx hardhat gbufr execute --loan ${loanName} --scenario ${scenario} --network ${network}${vShort}`);

    console.log("--- FORWARDING TIME ---");
    run(`npx hardhat oracle forward --seconds 150000 --network ${network}${vFlag}`);

    console.log("--- CHECKING STATUS AFTER FORWARD ---");
    run(`npx hardhat gbufr introspect --loan ${loanName} --scenario ${scenario} --network ${network}${vFlag}`);

    console.log("--- EMERGENCY EXIT ---");
    run(`npx hardhat gbufr emergency-exit --loan ${loanName} --scenario ${scenario} --network ${network}${vShort}`);

    console.log("--- FINAL STATUS ---");
    run(`npx hardhat gbufr introspect --loan ${loanName} --scenario ${scenario} --network ${network}${vFlag}`);
}

main().catch(console.error);
