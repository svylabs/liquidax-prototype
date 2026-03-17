import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioFile = "scenarios/scenario-1-reverify.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioFile, "utf8"));
    const loan = scenario.parameters.loans.loan_S1_v5;

    const protection = await ethers.getContractAt("MakerProtectionContract", loan.protectionAddr);

    const block = await ethers.provider.getBlock("latest");
    const expiry = await protection.protectionExpiry();
    const activated = await protection.isActivated();
    const expired = await protection.isExpired();

    console.log("Current time:", block?.timestamp);
    console.log("Expiry time: ", expiry.toString());
    console.log("Is Activated:", activated);
    console.log("Is Expired:  ", expired);
}

main().catch(console.error);
