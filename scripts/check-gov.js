const { ethers } = require("hardhat");

async function main() {
    const addr = "0xE72DCE90B3215A2ae03D72510A44988b053cDa7b";
    const code = await ethers.provider.getCode(addr);
    const bal = await ethers.provider.getBalance(addr);
    console.log(`Addr: ${addr}`);
    console.log(`Code: ${code.length > 2 ? 'CONTRACT' : 'EOA'}`);
    console.log(`Balance: ${ethers.formatEther(bal)} ETH`);
}

main().catch(console.error);
