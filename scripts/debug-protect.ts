import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    if (!scenarioPath) throw new Error("SCENARIO env var required");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    
    // Find the GhostBuffer address for loan_S1
    const loan = scenario.parameters.loans["loan_S1"];
    const bufferAddr = loan.protectionAddr;
    console.log(`Checking GhostBuffer at ${bufferAddr}`);

    const [signer] = await ethers.getSigners();
    const buffer = await ethers.getContractAt("MakerProtectionContract", bufferAddr, signer);

    try {
        console.log("Simulating protect()...");
        await buffer.protect.staticCall();
        console.log("Success! (Wait, why did it revert in the real tx?)");
    } catch (e: any) {
        console.log("Revert Reason found!");
        console.log(e);
        if (e.data) {
           const decoded = buffer.interface.parseError(e.data);
           console.log("Decoded Error:", decoded);
        }
    }
}

main().catch(console.error);
