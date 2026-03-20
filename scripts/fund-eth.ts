import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    if (!scenarioPath) {
        throw new Error("SCENARIO env var required");
    }
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

    const [deployer] = await ethers.getSigners();
    console.log("Deployer balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

    for (const actor of scenario.actors) {
        console.log(`Funding ${actor.name} (${actor.address}) with 50 ETH...`);
        const bal = await ethers.provider.getBalance(actor.address);
        if (bal < ethers.parseEther("50.0")) {
            const tx = await deployer.sendTransaction({
                to: actor.address,
                value: ethers.parseEther("50.0") - bal
            });
            await tx.wait();
            console.log(`[SUCCESS] ${actor.name} funded with 50 ETH`);
        } else {
            console.log(`${actor.name} already has ${ethers.formatEther(bal)} ETH`);
        }
    }
}

main().catch(console.error);
