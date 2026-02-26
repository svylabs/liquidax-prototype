import { ethers } from "hardhat";
import { MCD_VAT, MCD_SPOTTER, ILK_ETH_A } from "../test/addresses";
import { IVAT_ABI, ISPOTTER_ABI } from "../test/abis";

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log(`Testing from: ${deployer.address}`);

    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
    const spotter = await ethers.getContractAt(ISPOTTER_ABI, MCD_SPOTTER);

    console.log("Fetching Vat.ilks...");
    try {
        const res = await vat.ilks(ILK_ETH_A);
        console.log(`Vat.ilks: Art=${res.Art}, rate=${res.rate}, spot=${res.spot}, line=${res.line}, dust=${res.dust}`);
    } catch (e: any) {
        console.log("Vat.ilks failed!");
    }

    console.log("Fetching Spotter.ilks...");
    try {
        const res = await spotter.ilks(ILK_ETH_A);
        console.log(`Spotter.ilks: pip=${res.pip}, mat=${res.mat}`);
    } catch (e: any) {
        console.log("Spotter.ilks failed!");
    }

    console.log("Fetching Spotter.par()...");
    try {
        const par = await spotter.par();
        console.log(`Spotter.par: ${par}`);
    } catch (e: any) {
        console.log("Spotter.par failed!");
        console.log(e);
    }
}

main().catch(console.error);
