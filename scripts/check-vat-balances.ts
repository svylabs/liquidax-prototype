import { ethers } from "hardhat";
import { IVAT_ABI, ICDP_MANAGER_ABI } from "../test/abis";
import { MCD_VAT, CDP_MANAGER } from "../test/addresses";
import * as fs from "fs";
import * as path from "path";

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "demo.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const alice = scenario.actors.find((a: any) => a.name === "Alice");
    if (!alice) throw new Error("Alice not found");

    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER);
    const cdpId = alice.state.cdpId;
    const urn = await manager.urns(cdpId);
    const protectionAddr = alice.state.protectionAddr;

    console.log(`--- Vat Balances (DAI/RAD) ---`);
    const urnBal = await vat.dai(urn);
    const managerBal = await vat.dai(CDP_MANAGER);
    const protectionBal = await vat.dai(protectionAddr);

    console.log(`Urn (${urn}): ${urnBal}`);
    console.log(`Manager (${CDP_MANAGER}): ${managerBal}`);
    console.log(`Protection (${protectionAddr}): ${protectionBal}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
