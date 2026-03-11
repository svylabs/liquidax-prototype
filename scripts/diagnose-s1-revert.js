const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    const scenarioPath = path.join(process.cwd(), "scenarios", "scenario-1-refined.json");
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

    const botActor = scenario.actors.find(a => a.name === "Bot_S1");
    const wallet = new ethers.Wallet(botActor.privateKey, ethers.provider);

    const loan = scenario.parameters.loans.loan_S1;
    const protectionAddr = loan.protectionAddr;
    const strategyAddr = scenario.system.strategies.SimpleDiscountRecoveryStrategy;

    console.log(`Diagnosing emergencyExit for loan_S1 at ${protectionAddr}...`);

    const protection = await ethers.getContractAt([
        "function emergencyExit(address strategy, bytes calldata data) external",
        "function isExpired() view returns (bool)",
        "function protectionExpiry() view returns (uint256)",
        "function getCurrentPrice(bytes32 ilk) view returns (uint256)",
        "function cdpManager() view returns (address)",
        "function cdpId() view returns (uint256)",
        "function underwriterPool() view returns (address)",
        "function totalUsed() view returns (uint256)"
    ], protectionAddr, wallet);

    try {
        const poolAddr = await protection.underwriterPool();
        const totalUsed = await protection.totalUsed();
        console.log(`Pool: ${poolAddr}, TotalUsed: ${ethers.formatEther(totalUsed)}`);

        const cdpManagerAddr = await protection.cdpManager();
        const cdpId = await protection.cdpId();
        const cdpManager = await ethers.getContractAt(["function ilks(uint256) view returns (bytes32)"], cdpManagerAddr);
        const ilk = await cdpManager.ilks(cdpId);

        console.log(`ILK: ${ilk}`);

        try {
            const price = await protection.getCurrentPrice(ilk);
            console.log(`Price: ${ethers.formatUnits(price, 27)}`);
        } catch (e) {
            console.log(`getCurrentPrice FAILED: ${e.message}`);
        }

        const WETH_ADDR = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
        const weth = await ethers.getContractAt(["function balanceOf(address) view returns (uint256)"], WETH_ADDR);
        console.log(`MPC WETH Balance: ${ethers.formatEther(await weth.balanceOf(protectionAddr))}`);
        console.log(`Pool WETH Balance: ${ethers.formatEther(await weth.balanceOf(poolAddr))}`);

        await protection.emergencyExit.staticCall(strategyAddr, "0x");
        console.log("Static call succeeded!");
    } catch (err) {
        console.log("--- Revert Reason ---");
        if (err.data) {
            console.log("Data:", err.data);
        } else {
            console.log("Full error:", err);
        }
    }
}

main().catch(console.error);
