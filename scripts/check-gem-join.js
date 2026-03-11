const { ethers } = require("hardhat");

async function main() {
    const MCD_JOIN_ETH_A = "0x2f0b23f53734252bda2277357e97e1517d6b042a";
    const [signer] = await ethers.getSigners();
    const join = await ethers.getContractAt([
        "function gem() view returns (address)",
        "function exit(address, uint256) external"
    ], MCD_JOIN_ETH_A);

    try {
        const gem = await join.gem();
        console.log("gemJoin has gem():", gem);
    } catch (e) {
        console.log("gemJoin does NOT have gem(). Error:", e.message);
    }
}

main().catch(console.error);
