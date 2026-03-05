import { ethers } from "hardhat";
import * as fs from "fs";
import {
    PROXY_REGISTRY,
    PROXY_ACTIONS,
    CDP_MANAGER,
    MCD_JUG,
    MCD_JOIN_ETH_A,
    MCD_JOIN_DAI,
    ILK_ETH_A,
    MCD_VAT
} from "../test/addresses";
import { IDS_PROXY_ABI, IPROXY_ACTIONS_ABI, IVAT_ABI } from "../test/abis";

async function main() {
    const scenarioPath = "./scenarios/gastank-v1.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const aliceActor = scenario.actors.find((a: any) => a.name === 'Alice_V1');
    const wallet = new ethers.Wallet(aliceActor.privateKey, ethers.provider);

    const registry = await ethers.getContractAt([
        "function proxies(address) view returns (address)"
    ], PROXY_REGISTRY, wallet);
    const proxyAddr = await registry.proxies(wallet.address);
    console.log(`Proxy Addr: ${proxyAddr}`);

    const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, wallet);
    const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, wallet);

    const lockEth = ethers.parseEther("10");
    const drawDai = ethers.parseEther("8000");

    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
    const { dust, line } = await vat.ilks(ILK_ETH_A);
    const Line = await vat.Line();

    console.log(`System Limits:`);
    console.log(`- ETH-A Dust: ${Number(dust / 10n ** 40n) / 1e5} DAI`);
    console.log(`- ETH-A Line: ${Number(line / 10n ** 40n) / 1e5} DAI`);
    console.log(`- Global Line: ${Number(Line / 10n ** 40n) / 1e5} DAI`);

    const openLockDrawCalldata = proxyActions.interface.encodeFunctionData(
        "openLockETHAndDraw",
        [CDP_MANAGER, MCD_JUG, MCD_JOIN_ETH_A, MCD_JOIN_DAI, ILK_ETH_A, drawDai]
    );

    console.log("Simulating vault opening...");
    try {
        await proxy.execute.staticCall(PROXY_ACTIONS, openLockDrawCalldata, {
            value: lockEth,
            gasLimit: 8000000
        });
        console.log("Static call succeeded!");
    } catch (e: any) {
        console.log("Static call failed!");
        if (e.data) {
            console.log(`Revert Data: ${e.data}`);
        } else {
            console.log(`Error Message: ${e.message}`);
        }
    }
}

main().catch(console.error);
