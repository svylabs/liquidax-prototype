import { ethers } from "hardhat";
import * as fs from "fs";

describe("Capture Logs", function () {
    it("should trigger rescue and show console logs", async function () {
        const scenarioPath = "scenarios/scenario-1-refined.json";
        const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
        const loanName = "loan_S1";
        const loan = scenario.parameters.loans[loanName];
        const protectionAddr = loan.protectionAddr;
        const botName = loan.bot || 'Bot_S1';
        const bot = scenario.actors.find((a: any) => a.name === botName || a.role === 'bot');
        const wallet = new ethers.Wallet(bot.privateKey, ethers.provider);

        const protection = await ethers.getContractAt([
            "function protect() external"
        ], protectionAddr, wallet);

        console.log("--- Triggering Protect in Test ---");
        try {
            const tx = await protection.protect({ gasLimit: 5_000_000 });
            await tx.wait();
            console.log("Success!");
        } catch (e: any) {
            console.log("Failed (expectedly if reverting)");
        }
    });
});
