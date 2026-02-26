import { ethers } from "hardhat";
import * as fs from "fs";
import { IDS_PROXY_ABI, IPROXY_ACTIONS_ABI, ICDP_MANAGER_ABI } from "../test/abis";
import { PROXY_ACTIONS, CDP_MANAGER } from "../test/addresses";

async function main() {
    const scenarioPath = "scenarios/repro-scenario.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const actor = scenario.actors.find((a: any) => a.name === 'Alice_S4');
    const wallet = new ethers.Wallet(actor.privateKey, ethers.provider);

    const loanName = "loan_S4";
    const loan = scenario.parameters.loans[loanName];
    const cdpId = loan.cdpId;
    const gbufr = scenario.parameters.gbufrs["gbufr_S4_trace"];
    const protectionAddr = gbufr.address;

    console.log(`Loan: ${loanName}, CDP: ${cdpId}`);
    console.log(`Protection Addr: ${protectionAddr}`);
    console.log(`Borrower Addr: ${wallet.address}`);

    const cdpManager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, wallet);
    const owner = await cdpManager.owns(cdpId);
    console.log(`Current Owner: ${owner}`);

    const proxyAddr = owner; // Assuming it's the proxy
    const proxy = new ethers.Contract(proxyAddr, IDS_PROXY_ABI, wallet);
    const proxyActions = new ethers.Interface(IPROXY_ACTIONS_ABI);

    const calldata = proxyActions.encodeFunctionData("give", [CDP_MANAGER, cdpId, protectionAddr]);
    console.log(`Proxy: ${proxyAddr}`);
    console.log(`Target: ${PROXY_ACTIONS}`);
    console.log(`Calldata: ${calldata}`);

    try {
        console.log("Executing via proxy...");
        const tx = await proxy.execute(PROXY_ACTIONS, calldata, { gasLimit: 800000 });
        console.log(`Tx sent: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log("Success!");
    } catch (e: any) {
        console.log("Failed!");
        console.log(e);
    }
}

main().catch(console.error);
