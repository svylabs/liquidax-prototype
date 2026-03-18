import { ethers } from "hardhat";

async function main() {
    const MCD_JOIN_ETH_A = "0x2f0b23f53734252bda2277357e97e1517d6b042a";

    try {
        const res = await ethers.provider.call({ to: MCD_JOIN_ETH_A, data: "0x7bd2bea7" });
        console.log("gem() returned:", res);
    } catch (e) {
        console.log("gem() reverted");
    }

    try {
        const res = await ethers.provider.call({ to: MCD_JOIN_ETH_A, data: "0xc5ce281e" });
        console.log("ilk() returned:", res);
    } catch (e) {
        console.log("ilk() reverted");
    }
}

main().catch(console.error);
