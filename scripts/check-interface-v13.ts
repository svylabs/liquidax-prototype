import { ethers } from "hardhat";
import { MCD_JOIN_ETH_A } from "../test/addresses";

async function main() {
    const addr = MCD_JOIN_ETH_A;
    console.log(`Checking interface of ${addr}...`);

    const ethJoin = await ethers.getContractAt([
        "function vat() view returns (address)",
        "function ilk() view returns (bytes32)"
    ], addr);

    try {
        const vat = await ethJoin.vat();
        const ilk = await ethJoin.ilk();
        console.log(`Vat: ${vat}`);
        console.log(`Ilk: ${ilk}`);
    } catch (e) {
        console.log("Failed basic getter call");
    }

    const gemJoin = await ethers.getContractAt([
        "function gem() view returns (address)"
    ], addr);

    try {
        const gem = await gemJoin.gem();
        console.log(`Has gem(): ${gem}`);
    } catch (e) {
        console.log("Does NOT have gem() (likely EthJoin)");
    }
}

main().catch(console.error);
