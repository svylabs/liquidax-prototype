import { ethers } from "hardhat";
import { expect } from "chai";
import * as fs from "fs";
import * as path from "path";

describe("Debug Emergency Exit", function () {
    it("should show trace for emergencyExit", async function () {
        const scenarioPath = path.join(process.cwd(), "scenarios", "scenario-1-refined.json");
        const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

        const botActor = scenario.actors.find((a: any) => a.name === "Bot_S1");
        const wallet = new ethers.Wallet(botActor.privateKey, ethers.provider);

        const loan = scenario.parameters.loans.loan_S1;
        const protectionAddr = loan.protectionAddr;
        const strategyAddr = scenario.system.strategies.SimpleDiscountRecoveryStrategy;

        const protection = await ethers.getContractAt("MakerProtectionContract", protectionAddr, wallet);

        console.log("Triggering emergencyExit...");
        try {
            const tx = await protection.emergencyExit(strategyAddr, "0x", { gasLimit: 8_000_000 });
            await tx.wait();
            console.log("Success!");
        } catch (err: any) {
            console.log("Revert detected!");
            // Hardhat will often show the trace here if run with --vv or similar, 
            // but we can also inspect the error object.
            throw err;
        }
    });
});
