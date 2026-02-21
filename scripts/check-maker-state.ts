import { ethers } from "hardhat";
import { IVAT_ABI } from "../test/abis";
import { MCD_VAT, ILK_ETH_A } from "../test/addresses";

async function main() {
    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
    const { Art, rate, spot, line, dust } = await vat.ilks(ILK_ETH_A);
    const globalLine = await vat.Line();

    console.log(`--- ETH-A Stats ---`);
    console.log(`Art (Total Debt Shares): ${Art}`);
    console.log(`Rate (Accumulated Rate): ${rate}`);
    console.log(`Spot (Price/Mat): ${spot}`);
    console.log(`Line (Debt Ceiling): ${line}`);
    console.log(`Dust (Min Debt): ${dust}`);
    console.log(`--- Global Stats ---`);
    console.log(`Line (Global Ceiling): ${globalLine}`);

    const totalDebt = (BigInt(Art) * BigInt(rate)) / BigInt(10) ** BigInt(45);
    const lineFormatted = BigInt(line) / BigInt(10) ** BigInt(45); // line is in RAD
    console.log(`Total Debt: ${totalDebt} DAI`);
    console.log(`Ceiling: ${lineFormatted} DAI`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
