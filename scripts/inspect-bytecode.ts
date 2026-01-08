
import { ethers } from "hardhat";
import { MCD_JOIN_ETH_A } from "../test/addresses";

async function main() {
    const code = await ethers.provider.getCode(MCD_JOIN_ETH_A);
    console.log("Bytecode length:", code.length);
    // join(address) is b304191c
    if (code.includes("b304191c")) {
        console.log("Found join(address)");
    } else {
        console.log("NOT found join(address)");
    }
    // join(address,uint256) is 3b4b5055
    if (code.includes("3b4b5055")) {
        console.log("Found join(address,uint256)");
    } else {
        console.log("NOT found join(address,uint256)");
    }
}

main();
