import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "demo.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const alice = scenario.actors.find((a: any) => a.name === "Alice");
    const bob = scenario.actors.find((a: any) => a.name === "Bob");
    if (!alice || !bob) throw new Error("Alice or Bob not found");

    const wallet = new ethers.Wallet(bob.privateKey, ethers.provider);
    const protectionAddr = alice.state.protectionAddr;
    console.log(`Protecting for Alice via Bot Bob (${wallet.address}) at Peglock ${protectionAddr}...`);

    const protection = await ethers.getContractAt([
        "function protect() external",
        "function totalBuffer() view returns (uint256)",
        "function totalUsed() view returns (uint256)",
        "function asset() view returns (address)"
    ], protectionAddr, wallet);

    try {
        const tx = await (protection as any).protect({ gasLimit: 8_000_000 });
        console.log(`Tx sent: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`Status: ${receipt.status}`);
    } catch (err: any) {
        console.error("Error protecting:");
        if (err.data) {
            console.error("Revert data:", err.data);
            // Try to decode common errors if possible
        }
        console.error(err);
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
