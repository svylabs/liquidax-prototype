const { ethers } = require("hardhat");

async function main() {
    const user = "0xAbF4090A7d58a09B70Ed1ec9Cc1405A64E813842"; // Alice_S1
    const registryAddr = "0x89D58d43E06eB54D49520427Ba0b0439589d7A9a"; // PROXY_REGISTRY from addresses.ts? No, let's use the one from code.

    // Actually let's just use the addresses from the project
    const { PROXY_REGISTRY } = require("../test/addresses");
    const { IPROXY_REGISTRY_ABI, IDS_PROXY_ABI } = require("../test/abis");

    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY);
    const proxyAddr = await registry.proxies(user);
    console.log(`Proxy for ${user}: ${proxyAddr}`);

    if (proxyAddr !== ethers.ZeroAddress) {
        const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr);
        const owner = await proxy.owner();
        console.log(`Proxy owner: ${owner}`);
        console.log(`Is owner match? ${owner.toLowerCase() === user.toLowerCase()}`);
    }

    const balance = await ethers.provider.getBalance(user);
    console.log(`Alice balance: ${ethers.formatEther(balance)} ETH`);

    const { DAI } = require("../test/addresses");
    const { IERC20_ABI } = require("../test/abis");
    const dai = await ethers.getContractAt(IERC20_ABI, DAI);
    const daiBal = await dai.balanceOf(user);
    console.log(`Alice DAI balance: ${ethers.formatEther(daiBal)} DAI`);
}

main().catch(console.error);
