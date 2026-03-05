
import { ethers } from "hardhat";

async function main() {
    const deployer = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    await ethers.provider.send("hardhat_setBalance", [
        deployer,
        "0x21E19E0C9BAB2400000" // 10,000 ETH
    ]);
    console.log("Topup complete!");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
