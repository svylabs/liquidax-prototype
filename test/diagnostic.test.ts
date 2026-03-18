import { ethers, network } from "hardhat";
import { expect } from "chai";
import fs from "fs";

describe("Emergency Exit Diagnostic", function () {
    it("Should provide detailed logs of the emergency exit", async function () {
        // Fork the running localnet into this process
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
        // Increase block time to ensure we are not at genesis of fork
        await network.provider.send("evm_mine");
        // Fork the running localnet into this process
        // We'll use the latest scenario file
        const scenariosDir = "scenarios";
        const files = fs.readdirSync(scenariosDir).filter(f => f.startsWith("run-scenario-1-") && f.endsWith(".json"));
        files.sort().reverse();
        const scenarioPath = `${scenariosDir}/${files[0]}`;
        console.log("Using scenario:", scenarioPath);

        const data = JSON.parse(fs.readFileSync(scenarioPath, "utf-8"));
        const loanName = "loan_S1";
        const loan = data.parameters.loans[loanName];
        const bufferAddr = loan.protectionAddr;
        const strategyAddr = data.system.strategies["SimpleDiscountRecoveryStrategy"];

        const botAddr = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
        await network.provider.request({
            method: "hardhat_impersonateAccount",
            params: [botAddr],
        });
        await network.provider.send("hardhat_setBalance", [botAddr, "0x100000000000000000"]);
        const bot = await ethers.getSigner(botAddr);

        const mpc = await ethers.getContractAt("MakerProtectionContract", bufferAddr, bot);

        console.log("Buffer Addr:", bufferAddr);
        console.log("Block timestamp:", (await ethers.provider.getBlock("latest"))?.timestamp);

        const isActivated = await mpc.isActivated();
        const expiry = await mpc.protectionExpiry();
        const isExpired = await mpc.isExpired();

        console.log("Is Activated:", isActivated);
        console.log("Expiry:", expiry.toString());
        console.log("Is Expired:", isExpired);
        console.log("Total Used:", (await mpc.totalUsed()).toString());
        console.log("Underwriter Pool:", await mpc.underwriterPool());

        console.log("--- STARTING EMERGENCY EXIT ---");
        try {
            const tx = await mpc.emergencyExit(strategyAddr, "0x", { gasLimit: 5_000_000 });
            const receipt = await tx.wait();
            console.log("--- SUCCESS! ---");
            console.log("Gas used:", receipt?.gasUsed.toString());
        } catch (e: any) {
            console.log("--- FAILED! ---");
            // The console.logs from Solidity should have appeared in the terminal above this.
            throw e;
        }
    });
});
