import { ethers } from "hardhat";
import { MCD_VAT, MCD_SPOTTER, CDP_MANAGER, MCD_JOIN_ETH_A, MCD_JOIN_DAI } from "../test/addresses";

async function main() {
    const addresses = {
        MCD_VAT,
        MCD_SPOTTER,
        CDP_MANAGER,
        MCD_JOIN_ETH_A,
        MCD_JOIN_DAI
    };

    for (const [name, addr] of Object.entries(addresses)) {
        const code = await ethers.provider.getCode(addr);
        console.log(`${name} (${addr}): ${code === "0x" ? "NO CODE" : "HAS CODE (" + (code.length / 2 - 1) + " bytes)"}`);
    }
}

main().catch(console.error);
