import { ethers } from "hardhat";
import { WETH } from "../test/addresses";
import { loadScenario, getActor, getWallet } from "./actors/actor-utils";

async function main() {
    const scenarioPath = process.argv[2];
    const actorName = process.argv[3];
    const amount = process.argv[4] || "10.0";

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error("Actor not found");

    const wallet = await getWallet(actor.privateKey);
    const weth = await ethers.getContractAt([
        "function deposit() public payable",
        "function balanceOf(address) view returns (uint256)"
    ], WETH, wallet);

    console.log(`Wrapping ${amount} ETH for ${actorName}...`);
    await (await weth.deposit({ value: ethers.parseEther(amount) })).wait();
    console.log(`Done! New WETH Balance: ${ethers.formatEther(await weth.balanceOf(actor.address))} WETH`);
}

main().catch(console.error);
