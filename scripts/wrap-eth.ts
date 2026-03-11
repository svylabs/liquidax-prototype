import { getWallet, loadScenario, getActor, log } from "./actors/actor-utils";
import { WETH } from "../test/addresses";
import { IWETH_ABI } from "../test/abis";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    const actorName = process.env.ACTOR;
    const amount = process.env.AMOUNT || "10";

    if (!scenarioPath || !actorName) {
        console.error("Usage: SCENARIO=<path> ACTOR=<name> [AMOUNT=<eth>] npx hardhat run scripts/wrap-eth.ts");
        process.exit(1);
    }

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const wallet = await getWallet(actor.privateKey);
    const weth = await (require("hardhat")).ethers.getContractAt(IWETH_ABI, WETH, wallet);

    const amountWei = (require("hardhat")).ethers.parseEther(amount);
    log.info(`${actorName} wrapping ${amount} ETH into WETH...`);

    const tx = await weth.deposit({ value: amountWei });
    await tx.wait();

    log.success(`${actorName} now has WETH.`);
}

if (require.main === module) {
    main().catch(console.error);
}
