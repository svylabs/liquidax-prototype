import { ethers } from "hardhat";
import * as fs from "fs";
import { ICDP_MANAGER_ABI, IVAT_ABI, IWETH_ABI } from "../test/abis";

async function main() {
    const scenarioPath = "scenarios/repro-scenario.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

    const loanName = "loan_S3_debug";
    const loan = scenario.parameters.loans[loanName];
    if (!loan) {
        console.log("No loan_S3_final found. Run the flow first.");
        return;
    }
    const protectionAddr = loan.protectionAddr;

    const bot = scenario.actors.find((a: any) => a.name === 'Bot_S3_final');
    const wallet = new ethers.Wallet(bot.privateKey, ethers.provider);

    console.log(`Debugging Protection at: ${protectionAddr}`);
    console.log(`Bot balance: ${ethers.formatEther(await ethers.provider.getBalance(wallet.address))} ETH`);

    const protection = await ethers.getContractAt([
        "function protect() external",
        "function getHealthFactor() view returns (uint256)",
        "function totalBuffer() view returns (uint256)",
        "function totalUsed() view returns (uint256)",
        "function isActivated() view returns (bool)",
        "error BufferNotActivated()",
        "error InsufficientBuffer()"
    ], protectionAddr, wallet);

    console.log(`HF: ${ethers.formatEther(await protection.getHealthFactor())}`);
    console.log(`Buffer: ${ethers.formatEther(await protection.totalBuffer())} / ${ethers.formatEther(await protection.totalUsed())} used`);
    console.log(`Activated: ${await protection.isActivated()}`);

    try {
        console.log("Static calling protect()...");
        await protection.protect.staticCall();
        console.log("Static call succeeded (no revert)!");
    } catch (e: any) {
        console.log("Static call failed!");
        if (e.data) {
            console.log(`Revert data: ${e.data}`);
        } else if (e.error?.data) {
            console.log(`Revert data (error.data): ${e.error.data}`);
        } else {
            console.log(e);
        }
    }
}

main().catch(console.error);
