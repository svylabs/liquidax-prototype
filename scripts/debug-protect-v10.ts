import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioFile = "scenarios/scenario-1-reverify.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioFile, "utf8"));
    const loan = scenario.parameters.loans.loan_S1_v16;

    const botActor = scenario.actors.find((a: any) => a.role === "bot");
    const wallet = new ethers.Wallet(botActor.privateKey, ethers.provider);

    console.log("Calling protect() on", loan.protectionAddr, "as", wallet.address);
    const protection = await ethers.getContractAt("MakerProtectionContract", loan.protectionAddr, wallet);

    try {
        const hf = await protection.getHealthFactor();
        console.log("Current Health Factor:", ethers.formatEther(hf));
    } catch (e) {
        console.log("Failed to get HF");
    }

    try {
        console.log("Simulating with staticCall...");
        await protection.protect.staticCall({ gasLimit: 1_000_000 });
        console.log("Static call succeeded!");
    } catch (err: any) {
        console.log("Static call REVERTED:", err.message);
    }

    try {
        console.log("Sending transaction...");
        const tx = await protection.protect({ gasLimit: 1_000_000 });
        console.log("Tx sent:", tx.hash);
        const receipt = await tx.wait();
        console.log("Success! Gas:", receipt?.gasUsed.toString());
    } catch (err: any) {
        console.log("FAILED!");
        if (err.data) {
            console.log("Revert Data:", err.data);
        } else {
            console.log(err);
        }
    }
}

main().catch(console.error);
