const { ethers } = require("hardhat");
async function main() {
    const joinAddr = "0x2f0b23f53734252bda2277357e97e1517d6b042a";
    const wethAddr = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
    const urn = "0x044e7ce211A978276969b16313b583166Ba2e570";

    const [deployer] = await ethers.getSigners();
    console.log("Testing WETH join from:", deployer.address);

    const weth = await ethers.getContractAt([
        "function approve(address, uint256) public returns (bool)",
        "function deposit() public payable"
    ], wethAddr, deployer);

    const join = await ethers.getContractAt([
        "function join(address, uint256) external"
    ], joinAddr, deployer);

    try {
        console.log("Wrapping 1 ETH to WETH...");
        await (await weth.deposit({ value: ethers.parseEther("1.0") })).wait();

        console.log("Approving WETH...");
        await (await weth.approve(joinAddr, ethers.parseEther("1.0"))).wait();

        console.log("Attempting WETH join of 1.0...");
        const tx = await join.join(urn, ethers.parseEther("1.0"));
        await tx.wait();
        console.log("WETH Join succeeded!");
    } catch (e) {
        console.log("WETH Join failed!");
        console.log(e.message);
    }
}
main();
