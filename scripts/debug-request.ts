import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/gastank-v1.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));

    const loanName = "loan_G";
    const loan = scenario.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr; // Should be the latest one if updated
    const poolAddr = scenario.system.pools.main_pool_G;

    console.log(`Pool: ${poolAddr}`);
    console.log(`Buffer: ${bufferAddr}`);

    const Alice = "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384";
    const signer = await ethers.getImpersonatedSigner(Alice);

    const daiAddr = "0x6b175474e89094c44da98b954eedeac495271d0f";
    const dai = await ethers.getContractAt("IERC20", daiAddr, signer);

    const aliceBal = await dai.balanceOf(Alice);
    const poolBal = await dai.balanceOf(poolAddr);

    console.log(`\nBalances:`);
    console.log(`- Alice Balance: ${ethers.formatEther(aliceBal)} DAI`);
    console.log(`- Pool Balance: ${ethers.formatEther(poolBal)} DAI`);

    const aliceAllowance = await dai.allowance(Alice, poolAddr);
    console.log(`- Alice -> Pool Allowance: ${ethers.formatEther(aliceAllowance)} DAI`);

    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, signer);

    const bufferAmountWei = ethers.parseEther("10000");
    const durationSec = 30n * 86400n;
    const dropsCount = 1n;
    const protocolFeeWei = ethers.parseEther("0.01");

    console.log("\nSimulating requestLiquidity(10000 DAI)...");
    try {
        await pool.requestLiquidity.staticCall(bufferAmountWei, durationSec, dropsCount, bufferAddr, {
            value: protocolFeeWei
        });
        console.log("Static call succeeded!");
    } catch (e: any) {
        console.log("Static call failed!");
        if (e.data) {
            console.log(`Revert Data: ${e.data}`);
            // Check for Dai/insufficient-balance
            if (e.data.includes("4461692f696e73756666696369656e742d62616c616e6365")) {
                console.log("Decoded Error: Dai/insufficient-balance");
            }
        } else {
            console.log(`Error Message: ${e.message}`);
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
