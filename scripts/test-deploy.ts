import { ethers } from "hardhat";
import * as fs from "fs";
import {
    MCD_VAT,
    MCD_SPOTTER,
    CDP_MANAGER,
    MCD_JOIN_ETH_A,
    DAI,
    WETH
} from "../test/addresses";

async function main() {
    const scenarioPath = "scenarios/repro-scenario.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    const actor = scenario.actors.find((a: any) => a.name === 'Bot_S3');
    const wallet = new ethers.Wallet(actor.privateKey, ethers.provider);

    console.log(`Deploying with: ${wallet.address}`);
    const balance = await ethers.provider.getBalance(wallet.address);
    console.log(`Balance: ${ethers.formatEther(balance)} ETH`);

    const ProtectionFactory = await ethers.getContractFactory("MakerProtectionContract", wallet);

    console.log("Attempting deployment...");
    try {
        const protection = await ProtectionFactory.deploy(
            "0x0000000000000000000000000000000000000001", // borrower
            3600, // fillDuration
            3600 * 24 * 30, // protectionDuration
            ethers.parseEther("1"), // minBuffer
            DAI, // asset
            0, // fundingModel
            1, // mechanism (RepayDebt)
            1, // strategy (OneShot)
            MCD_VAT,
            MCD_SPOTTER,
            CDP_MANAGER,
            DAI,           // _daiJoin
            MCD_JOIN_ETH_A, // _gemJoin
            32092, // cdpId
            ethers.parseUnits("1.1", 18), // trigger
            ethers.parseUnits("1.2", 18), // target
            false, // useEthJoin
            "0x0000000000000000000000000000000000000001" // treasury
        );
        await protection.waitForDeployment();
        console.log(`Deployed at: ${await protection.getAddress()}`);
    } catch (e: any) {
        console.log("Failed!");
        console.log(e);
    }
}

main().catch(console.error);
