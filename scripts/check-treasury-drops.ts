import { ethers } from "hardhat";

async function main() {
    const treasuryAddr = "0xE26CA6E3e7b014630663dC69Bb5eE878a746b1d5";
    const bufferAddr = "0x1bC9dB8E306357161c3F4Ef45CCAf3D91EBd1B43";

    const treasury = await ethers.getContractAt([
        "function bufferBountyBalance(address) view returns (uint256)",
        "function totalFeesCollected(address) view returns (uint256)"
    ], treasuryAddr);

    const drops = await treasury.bufferBountyBalance(bufferAddr);
    const fees = await treasury.totalFeesCollected(bufferAddr);

    console.log(`Treasury: ${treasuryAddr}`);
    console.log(`Buffer:   ${bufferAddr}`);
    console.log(`- Buffer Drops (bufferBountyBalance): ${drops}`);
    console.log(`- Fees Collected: ${ethers.formatEther(fees)} ETH`);
}

main().catch(console.error);
