import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "demo.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const bob = scenario.actors.find((a: any) => a.name === "Bob");
    if (!bob) throw new Error("Bob not found");

    console.log(`Funding Bob (${bob.address}) with 10 ETH...`);
    await network.provider.send("hardhat_setBalance", [
        bob.address,
        ethers.toBeHex(ethers.parseEther("10")),
    ]);
    console.log("Funded!");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
