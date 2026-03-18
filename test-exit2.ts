import { ethers, network } from "hardhat";
import fs from "fs";

async function main() {
    // Fork the running localnet into this process!
    await network.provider.request({
        method: "hardhat_reset",
        params: [
            {
                forking: {
                    jsonRpcUrl: "http://127.0.0.1:8545",
                },
            },
        ],
    });

    const scenarioPath = "scenarios/run-scenario-1-1773830775.json";
    const data = JSON.parse(fs.readFileSync(scenarioPath, "utf-8"));
    const loanName = "loan_S1";
    const loan = data.parameters.loans[loanName];

    const bufferAddr = loan.protectionAddr;
    const strategyAddr = data.system.strategies["SimpleDiscountRecoveryStrategy"];

    const botAddr = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    await ethers.provider.send("hardhat_impersonateAccount", [botAddr]);
    await ethers.provider.send("hardhat_setBalance", [botAddr, "0x100000000000000000"]);
    const bot = await ethers.getSigner(botAddr);

    const mpc = await ethers.getContractAt("MakerProtectionContract", bufferAddr, bot);

    console.log("Triggering emergency exit on forked state...");

    try {
        const tx = await mpc.emergencyExit(strategyAddr, "0x", { gasLimit: 5_000_000 });
        await tx.wait();
        console.log("Success!!!");
    } catch (e: any) {
        console.error("Reverted!");
    }
}

main().catch(console.error);
