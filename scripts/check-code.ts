import { ethers } from "hardhat";

async function main() {
    const code = await ethers.provider.getCode("0x2f0b23f53734252bda2277357e97e1517d6b042a");
    console.log("Code at MCD_JOIN_ETH_A:", code === "0x" ? "EMPTY" : `FOUND (${code.length} bytes)`);
}

main().catch(console.error);
