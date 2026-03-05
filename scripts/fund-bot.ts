import { ethers } from "hardhat";

async function main() {
    const botAddr = "0x2Fa55c4CD4BD760f0d8155b05a86E93237D1423e";
    const [deployer] = await ethers.getSigners();

    console.log(`Funding bot ${botAddr} with 1 ETH...`);
    const tx = await deployer.sendTransaction({
        to: botAddr,
        value: ethers.parseEther("1.0")
    });
    await tx.wait();
    console.log("Bot funded.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
