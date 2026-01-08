
import { ethers } from "hardhat";
import { MCD_JOIN_ETH_A } from "../test/addresses";

async function main() {
    const join = await ethers.getContractAt([
        "function gem() external view returns (address)",
        "function ilk() external view returns (bytes32)"
    ], MCD_JOIN_ETH_A);

    try {
        const gem = await join.gem();
        console.log("Gem address:", gem);
    } catch {
        console.log("No gem() function");
    }
}

main();
