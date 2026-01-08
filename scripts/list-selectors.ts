
import { ethers } from "hardhat";
import { MCD_JOIN_ETH_A } from "../test/addresses";

async function main() {
    const code = await ethers.provider.getCode(MCD_JOIN_ETH_A);
    console.log("Bytecode length:", code.length);

    // Look for PUSH4 (0x63) followed by 4 bytes
    const selectors = new Set();
    for (let i = 0; i < code.length - 5; i++) {
        if (code.substring(i, i + 2) === "63") {
            selectors.add(code.substring(i + 2, i + 10));
        }
    }

    console.log("Found likely selectors:");
    for (const s of Array.from(selectors)) {
        console.log(s);
    }
}

main();
