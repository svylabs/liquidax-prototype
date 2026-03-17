import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioFile = "scenarios/scenario-1-reverify.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioFile, "utf8"));
    const loan = scenario.parameters.loans.loan_S1_v8;

    const protection = await ethers.getContractAt("MakerProtectionContract", loan.protectionAddr);

    const hf = await protection.getHealthFactor();
    const trigger = await protection.triggerHF();
    const target = await protection.targetHF();
    const ceiling = await protection.EFFICIENCY_CEILING();

    console.log("Health Factor:      ", ethers.formatUnits(hf, 18));
    console.log("Trigger HF:         ", ethers.formatUnits(trigger, 18));
    console.log("Target HF:          ", ethers.formatUnits(target, 18));
    console.log("Efficiency Ceiling: ", ethers.formatUnits(ceiling, 18));

    const cdpManager = await ethers.getContractAt("ICdpManager", "0x5ef30b9986345249bc32d8928b7ee64de9435e390");
    const ilk = await cdpManager.ilks(loan.cdpId);
    const urn = await cdpManager.urns(loan.cdpId);
    const price = await protection.getCurrentPrice(ilk);
    const targetAmount = await protection.targetAmount();
    const balance = await (await ethers.getContractAt("IERC20", loan.assetAddr)).balanceOf(loan.protectionAddr);

    console.log("Target Amount:      ", ethers.formatUnits(targetAmount, 18));
    console.log("Contract Balance:   ", ethers.formatUnits(balance, 18));
    console.log("Price (Ray):        ", price.toString());
    console.log("Price (USD):        ", ethers.formatUnits(price, 27));

    const vat = await ethers.getContractAt("IVat", "0x35D1b3F3D7966A1DFe207aa4514C12a259A0492B");
    const urnData = await vat.urns(ilk, urn);
    const ilkData = await vat.ilks(ilk);

    console.log("Ink:", urnData.ink.toString());
    console.log("Art:", urnData.art.toString());
    console.log("Rate:", ilkData.rate.toString());
    console.log("Spot:", ilkData.spot.toString());
}

main().catch(console.error);
