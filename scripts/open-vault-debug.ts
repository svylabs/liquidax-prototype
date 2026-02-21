import { ethers } from "hardhat";
import { IPROXY_REGISTRY_ABI, IDS_PROXY_ABI, IPROXY_ACTIONS_ABI } from "../test/abis";
import { PROXY_REGISTRY, PROXY_ACTIONS, CDP_MANAGER, MCD_JOIN_ETH_A, ILK_ETH_A } from "../test/addresses";
import * as fs from "fs";
import * as path from "path";

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "demo.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const alice = scenario.actors.find((a: any) => a.name === "Alice");
    if (!alice) throw new Error("Alice not found");

    const wallet = new ethers.Wallet(alice.privateKey, ethers.provider);

    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, wallet);
    const proxyAddr = await registry.proxies(wallet.address);
    const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, wallet);
    const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, wallet);

    console.log(`Using Proxy: ${proxyAddr}`);
    console.log(`Depositing 1 ETH...`);

    const openLockEthCalldata = proxyActions.interface.encodeFunctionData(
        "openLockETH",
        [CDP_MANAGER, MCD_JOIN_ETH_A, ILK_ETH_A]
    );

    const tx = await proxy.execute(PROXY_ACTIONS, openLockEthCalldata, {
        value: ethers.parseEther("1.0"),
        gasLimit: 3_000_000
    });

    console.log(`Tx sent: ${tx.hash}`);
    const receipt = await tx.wait();
    console.log(`Status: ${receipt?.status}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
