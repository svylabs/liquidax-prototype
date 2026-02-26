import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/gastank-v1.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));

    const loanName = "loan_CI";
    const loan = scenario.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr;
    const poolAddr = scenario.system.pools.weth_pool_CI;

    console.log(`Pool: ${poolAddr}`);
    console.log(`Buffer: ${bufferAddr}`);

    const Alice = "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384";
    const signer = await ethers.getImpersonatedSigner(Alice);

    const assetAddr = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // WETH
    const asset = await ethers.getContractAt("IERC20", assetAddr, signer);

    const aliceBal = await asset.balanceOf(Alice);
    const poolBal = await asset.balanceOf(poolAddr);

    console.log(`\nBalances:`);
    console.log(`- Alice Balance: ${ethers.formatEther(aliceBal)} WETH`);
    console.log(`- Pool Balance: ${ethers.formatEther(poolBal)} WETH`);

    const aliceAllowance = await asset.allowance(Alice, poolAddr);
    console.log(`- Alice -> Pool Allowance: ${ethers.formatEther(aliceAllowance)} WETH`);

    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, signer);

    const bufferAmountWei = ethers.parseEther("2");
    const durationSec = 30n * 86400n;
    const dropsCount = 1n;
    const protocolFeeWei = ethers.parseEther("0.01");

    console.log("\nSimulating requestLiquidity(2 WETH)...");
    try {
        await pool.requestLiquidity.staticCall(bufferAmountWei, durationSec, dropsCount, bufferAddr, {
            value: protocolFeeWei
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

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
