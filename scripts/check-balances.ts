import { ethers } from "hardhat";
import { DAI, WETH } from "../test/addresses";
import { loadScenario, getActor } from "./actors/actor-utils";

async function main() {
    const scenarioPath = "scenarios/test-oneshot.json";
    const scenario = loadScenario(scenarioPath);
    const actors = ["alice", "bob"];

    const dai = await ethers.getContractAt(["function balanceOf(address) view returns (uint256)"], DAI);
    const weth = await ethers.getContractAt(["function balanceOf(address) view returns (uint256)"], WETH);

    for (const name of actors) {
        const actor = getActor(scenario, name);
        if (!actor) {
            console.log(`Actor ${name} not found`);
            continue;
        }
        const ethBal = await ethers.provider.getBalance(actor.address);
        const daiBal = await dai.balanceOf(actor.address);
        const wethBal = await weth.balanceOf(actor.address);

        console.log(`--- ${name} (${actor.address}) ---`);
        console.log(`ETH:  ${ethers.formatEther(ethBal)}`);
        console.log(`DAI:  ${ethers.formatEther(daiBal)}`);
        console.log(`WETH: ${ethers.formatEther(wethBal)}`);
    }
}

main().catch(console.error);
