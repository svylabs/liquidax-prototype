import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioFile = "scenarios/scenario-1-reverify.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioFile, "utf8"));
    const loan = scenario.parameters.loans.loan_S1_v5;
    const strategyName = "SimpleDiscountRecoveryStrategy";
    const strategyAddr = scenario.system.strategies[strategyName];

    console.log("Debugging emergency exit for loan:", loan.gbufrName);
    console.log("Strategy address:", strategyAddr);

    const protection = await ethers.getContractAt("MakerProtectionContract", loan.protectionAddr);

    try {
        const tx = await protection.emergencyExit(strategyAddr, "0x", { gasLimit: 5000000 });
        console.log("Transaction sent:", tx.hash);
        const receipt = await tx.wait();
        console.log("Transaction confirmed in block:", receipt?.blockNumber);
    } catch (e: any) {
        console.log("!!! REVERTED !!!");
        if (e.data) {
            console.log("Error data:", e.data);
            try {
                const decoded = protection.interface.parseError(e.data);
                console.log("Decoded error:", decoded);
            } catch (ex) {
                console.log("Could not decode error with protection interface");
            }
        } else {
            console.log(e);
        }
    }
}

main().catch(console.error);
