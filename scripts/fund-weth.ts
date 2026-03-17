import { ethers } from "hardhat";
import { WETH } from "../test/addresses";
import { IWETH_ABI } from "../test/abis";
import * as fs from "fs";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    if (!scenarioPath) {
        throw new Error("SCENARIO env var required");
    }
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

    const weth = await ethers.getContractAt(IWETH_ABI, WETH);

    for (const actor of scenario.actors) {
        if (actor.name === "Alice_S1" || actor.name === "Bob_S1") {
            console.log(`Funding ${actor.name} (${actor.address}) with 5 WETH...`);
            const wallet = new ethers.Wallet(actor.privateKey, ethers.provider);
            const wethWithSigner = weth.connect(wallet) as any;

            // First check balance
            const bal = await weth.balanceOf(actor.address);
            if (bal < ethers.parseEther("5")) {
                const tx = await wethWithSigner.deposit({ value: ethers.parseEther("5") });
                await tx.wait();
                console.log(`[SUCCESS] ${actor.name} funded with 5 WETH`);
            } else {
                console.log(`${actor.name} already has enough WETH`);
            }
        }
    }
}

main().catch(console.error);
