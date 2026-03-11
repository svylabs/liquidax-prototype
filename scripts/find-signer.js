const { ethers } = require("hardhat");

async function main() {
    const target = "0xE72DCE90B3215A2ae03D72510A44988b053cDa7b";
    const signers = await ethers.getSigners();
    for (let i = 0; i < signers.length; i++) {
        if (signers[i].address.toLowerCase() === target.toLowerCase()) {
            console.log(`FOUND! Signer index ${i} matches ${target}`);
            return;
        }
    }
    console.log("Not found among signers.");
}

main().catch(console.error);
