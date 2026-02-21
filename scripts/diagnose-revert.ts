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
    console.log(`Diagnosing protect() for Alice at ${protectionAddr}...`);

    const protection = await ethers.getContractAt([
        "function protect() external",
        "function asset() view returns (address)"
    ], protectionAddr, wallet);

    try {
        await (protection as any).protect.staticCall();
        console.log("Static call succeeded (unexpectedly)");
    } catch (err: any) {
        console.log("--- Revert Reason ---");
        if (err.data) {
            console.log("Data:", err.data);
            // Try to decode common errors
            if (err.data.startsWith("0x08c379a0")) { // Error(string)
                const reason = ethers.AbiCoder.defaultAbiCoder().decode(["string"], "0x" + err.data.substring(10))[0];
                console.log("String Reason:", reason);
            } else if (err.data.startsWith("0x4e487b71")) { // Panic(uint256)
                console.log("Panic code:", ethers.AbiCoder.defaultAbiCoder().decode(["uint256"], "0x" + err.data.substring(10))[0]);
            }
        } else {
            console.log("Error object:", err);
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
