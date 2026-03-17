import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/scenario-1-reverify.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));
    const bufferAddr = scenario.parameters.loans.loan_S1.protectionAddr;

    console.log("Checking GhostBuffer at:", bufferAddr);
    const gbufr = await ethers.getContractAt("GhostBuffer", bufferAddr);

    const isActivated = await gbufr.isActivated();
    const protectionExpiry = await gbufr.protectionExpiry();
    const isExpired = await gbufr.isExpired();
    const block = await ethers.provider.getBlock("latest");
    const currentTime = block?.timestamp || 0;

    console.log("- isActivated:", isActivated);
    console.log("- protectionExpiry:", protectionExpiry.toString());
    console.log("- Current Time:     ", currentTime.toString());
    console.log("- isExpired:    ", isExpired);
    console.log("- Diff (Expiry - Now):", Number(protectionExpiry) - Number(currentTime));
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
