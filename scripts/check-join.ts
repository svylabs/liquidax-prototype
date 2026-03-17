import { ethers } from "hardhat";

async function main() {
    const addr = "0xC557AdfbF68ef7e5c8D524A9D57709019d76f84C";
    console.log("Checking Strategy address:", addr);
    const code = await ethers.provider.getCode(addr);
    console.log("Code length:", code.length);
    if (code === "0x") {
        console.log("!!! NOT DEPLOYED");
    }

    const join = await ethers.getContractAt([
        "function gem() view returns (address)",
        "function join(address, uint) external",
        "function join(address) external payable"
    ], addr);

    try {
        const gem = await join.gem();
        console.log("gem():", gem);
    } catch (e) {
        console.log("gem() failed");
    }

    try {
        // Just checking if static call works for interface check (won't really work for join)
        console.log("Checking join(address, uint256) existence...");
    } catch (e) { }
}

main().catch(console.error);
