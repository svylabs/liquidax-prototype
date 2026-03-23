import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    if (!scenarioPath) throw new Error("SCENARIO env var required");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));
    
    const poolAddr = scenario.parameters.pools["WethPool_S1"];
    console.log(`Checking Pool at ${poolAddr}`);

    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr);
    const assetAddr = await pool.asset();
    const asset = await ethers.getContractAt("IERC20", assetAddr);
    
    const totalAssets = await pool.totalAssets();
    const totalShares = await pool.totalShares();
    const deployedFunds = await pool.deployedFunds();
    const poolBalance = await asset.balanceOf(poolAddr);
    
    console.log(`Pool Stats:`);
    console.log(`  Total Assets: ${ethers.formatEther(totalAssets)}`);
    console.log(`  Total Shares: ${ethers.formatEther(totalShares)}`);
    console.log(`  Deployed Funds: ${ethers.formatEther(deployedFunds)}`);
    console.log(`  Asset Balance: ${ethers.formatEther(poolBalance)}`);

    const bob = scenario.actors["Bob_S1"];
    const bobAddr = bob.address;
    console.log(`Checking Bob (${bobAddr}):`);
    
    const shares = await pool.shares(bobAddr);
    const principal = await pool.principal(bobAddr);
    console.log(`  Shares: ${ethers.formatEther(shares)}`);
    console.log(`  Principal: ${ethers.formatEther(principal)}`);

    const assets = await pool.totalAssets();
    if (totalShares > 0) {
        const currentValue = (shares * assets) / totalShares;
        console.log(`  Current Value: ${ethers.formatEther(currentValue)}`);
    }
}

main().catch(console.error);
