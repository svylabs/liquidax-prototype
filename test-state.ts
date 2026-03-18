import { ethers } from "hardhat";
import fs from "fs";

async function main() {
    const scenariosDir = "scenarios";
    const files = fs.readdirSync(scenariosDir).filter(f => f.startsWith("run-scenario-1-") && f.endsWith(".json"));
    files.sort().reverse();
    const scenarioPath = `${scenariosDir}/${files[0]}`;
    console.log("Using scenario:", scenarioPath);

    const data = JSON.parse(fs.readFileSync(scenarioPath, "utf-8"));
    const loanName = "loan_S1";
    const loan = data.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr;

    const mpc = await ethers.getContractAt("MakerProtectionContract", bufferAddr);

    console.log("Checking state for", bufferAddr);
    try {
        console.log("Is Activated?", await mpc.isActivated());
        console.log("Is Expired?", await mpc.isExpired());
        console.log("Total Used?", (await mpc.totalUsed()).toString());
        console.log("Mechanism?", await mpc.mechanism());
        console.log("Underwriter Pool?", await mpc.underwriterPool());
        console.log("Block Timestamp?", (await ethers.provider.getBlock("latest"))?.timestamp);
        console.log("Expiry?", (await mpc.protectionExpiry()).toString());
    } catch (e: any) {
        console.error("Failed to read state:", e.message);
    }
}

main().catch(console.error);
