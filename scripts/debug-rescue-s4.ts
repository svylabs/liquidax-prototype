import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioPath = "scenarios/repro-scenario.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const botActor = scenario.actors.find((a: any) => a.name === 'Bot_S4');
    const wallet = new ethers.Wallet(botActor.privateKey, ethers.provider);

    const loanName = "loan_S4";
    const loan = scenario.parameters.loans[loanName];
    const protectionAddr = loan.protectionAddr;

    console.log(`Loan: ${loanName}`);
    console.log(`Protection Addr: ${protectionAddr}`);
    console.log(`Bot Addr: ${wallet.address}`);

    const protection = await ethers.getContractAt([
        "function protect() external",
        "function getHealthFactor() view returns (uint256)",
        "function triggerHF() view returns (uint256)",
        "function strategy() view returns (uint8)",
        "function isActivated() view returns (bool)",
        "function totalBuffer() view returns (uint256)",
        "function totalUsed() view returns (uint256)",
        "error BufferNotActivated()",
        "error InsufficientBuffer()"
    ], protectionAddr, wallet);

    try {
        const strategy = await protection.strategy();
        const hf = await protection.getHealthFactor();
        const trigger = await protection.triggerHF();
        console.log(`Strategy: ${strategy}`);
        console.log(`Current HF: ${ethers.formatEther(hf)}`);
        console.log(`Trigger HF: ${ethers.formatEther(trigger)}`);

        console.log("Simulating protect()...");
        await protection.protect.staticCall({
            gasLimit: 8000000
        });
        console.log("Static call succeeded!");
    } catch (e: any) {
        console.log("Static call failed!");
        if (e.data) {
            console.log(`Revert Data: ${e.data}`);
        } else {
            console.log(`Error: ${e.message}`);
        }
    }
}

main().catch(console.error);
