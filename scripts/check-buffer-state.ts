import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    if (!scenarioPath) throw new Error("SCENARIO env var required");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    
    // Check if loans["loan_S1"] exists
    const loanName = "loan_S1";
    const loan = scenario.parameters.loans?.[loanName] || scenario.parameters.loan;
    if (!loan) throw new Error(`Loan ${loanName} not found in scenario`);

    const bufferAddr = loan.protectionAddr;
    if (!bufferAddr) throw new Error(`Protection address not found for ${loanName}`);
    console.log(`Checking GhostBuffer state at ${bufferAddr}`);

    const [signer] = await ethers.getSigners();
    const weth = await ethers.getContractAt("IERC20", "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", signer);
    const balance = await weth.balanceOf(bufferAddr);
    console.log(`WETH Balance: ${ethers.formatEther(balance)}`);

    const buffer = await ethers.getContractAt("MakerProtectionContract", bufferAddr, signer);
    const totalBuffer = await buffer.totalBuffer();
    const totalUsed = await buffer.totalUsed();
    console.log(`Total Buffer: ${ethers.formatEther(totalBuffer)}, Total Used: ${ethers.formatEther(totalUsed)}`);

    const cdpId = await buffer.cdpId();
    const cdpMgr = await ethers.getContractAt("ICdpManager", "0x5ef30b9986345249bc32d8928b7ee64de9435e39", signer);
    const urnAddress = await cdpMgr.urns(cdpId);
    console.log(`CDP ID: ${cdpId}, URN: ${urnAddress}`);

    const vat = await ethers.getContractAt("IVat", "0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b", signer);
    const hopeJoin = await vat.can(bufferAddr, "0x2f0b23f53734252bda2277357e97e1517d6b042a");
    const hopeMgr = await vat.can(bufferAddr, "0x5ef30b9986345249bc32d8928b7ee64de9435e39");
    console.log(`Vat Hope: Join=${hopeJoin}, CdpMgr=${hopeMgr}`);
}

main().catch(console.error);
