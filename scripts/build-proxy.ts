import { ethers } from "hardhat";
import { IPROXY_REGISTRY_ABI } from "../test/abis";
import { PROXY_REGISTRY } from "../test/addresses";
import * as fs from "fs";
import * as path from "path";

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "demo.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const alice = scenario.actors.find((a: any) => a.name === "Alice");
    if (!alice) throw new Error("Alice not found");

    const wallet = new ethers.Wallet(alice.privateKey, ethers.provider);
    console.log(`Building DSProxy for Alice (${wallet.address})...`);

    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, wallet);

    let proxyAddr = await registry.proxies(wallet.address);
    if (proxyAddr === ethers.ZeroAddress) {
        const tx = await registry.build();
        console.log(`Tx sent: ${tx.hash}`);
        await tx.wait();
        proxyAddr = await registry.proxies(wallet.address);
        console.log(`DSProxy built at: ${proxyAddr}`);
    } else {
        console.log(`Alice already has a DSProxy at: ${proxyAddr}`);
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
