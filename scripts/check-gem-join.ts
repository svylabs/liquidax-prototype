import { ethers } from "hardhat";
import { MCD_JOIN_ETH_A } from "./test/addresses";

async function main() {
    const [signer] = await ethers.getSigners();
    const join = await ethers.getContractAt([
        "function gem() view returns (address)"
    ], MCD_JOIN_ETH_A);

    try {
        const gem = await join.gem();
        console.log("gemJoin has gem():", gem);
    } catch (e) {
        console.log("gemJoin does NOT have gem()");
    }
}

main();
