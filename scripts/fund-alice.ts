import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "demo.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const alice = scenario.actors.find((a: any) => a.name === "Alice");
    if (!alice) throw new Error("Alice not found");

    console.log(`Funding Alice (${alice.address}) with 100 ETH...`);
    await network.provider.send("hardhat_setBalance", [
        alice.address,
        ethers.toBeHex(ethers.parseEther("100")),
    ]);
    console.log("Funded!");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
