import { ethers } from "hardhat";

async function main() {
    const block = await ethers.provider.getBlock("latest");
    console.log("Current Block Time:", block?.timestamp);
    console.log("Date:", new Date((block?.timestamp || 0) * 1000).toISOString());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
