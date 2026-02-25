import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/gastank-v1.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));

    const loanName = "loan_G";
    const loan = scenario.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr;

    console.log(`Checking GhostBuffer at: ${bufferAddr}`);
    const GhostBuffer = await ethers.getContractAt("GhostBuffer", bufferAddr);

    try {
        const isActivated = await GhostBuffer.isActivated();
        const totalBuffer = await GhostBuffer.totalBuffer();
        const minimumBuffer = await GhostBuffer.minimumBuffer();
        const activationDeadline = await GhostBuffer.activationDeadline();
        const block = await ethers.provider.getBlock("latest");
        const blockTime = BigInt(block?.timestamp || 0);

        console.log(`- isActivated: ${isActivated}`);
        console.log(`- totalBuffer: ${ethers.formatEther(totalBuffer)}`);
        console.log(`- minimumBuffer: ${ethers.formatEther(minimumBuffer)}`);
        console.log(`- activationDeadline: ${activationDeadline}`);
        console.log(`- Block Time: ${blockTime}`);
        console.log(`- Funding Open: ${blockTime <= activationDeadline}`);
    } catch (e) {
        console.log("Failed to read GhostBuffer state. Is it deployed correctly?");
    }

    const poolName = "main_pool_G";
    const poolState = scenario.system?.pools?.[poolName] || scenario.parameters?.pools?.[poolName];
    if (!poolState) {
        console.log(`\nPool ${poolName} not found in scenario.`);
        return;
    }
    const poolAddr = typeof poolState === "string" ? poolState : poolState.address;
    console.log(`\nChecking Pool at: ${poolAddr}`);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr);

    try {
        const treasury = await pool.protocolTreasury();
        console.log(`- protocolTreasury: ${treasury}`);

        if (treasury !== ethers.ZeroAddress) {
            const treasuryContract = await ethers.getContractAt("ProtocolTreasury", treasury);
            const gov = await treasuryContract.governance();
            console.log(`- Treasury Governance: ${gov}`);

            const treasuryEthBal = await ethers.provider.getBalance(treasury);
            console.log(`- Treasury ETH Balance: ${ethers.formatEther(treasuryEthBal)} ETH`);

            const bufferBounties = await treasuryContract.bufferBountyBalance(bufferAddr);
            console.log(`- Buffer Bounty Balance: ${bufferBounties} drops`);

            const govContract = await ethers.getContractAt("ProtocolGovernance", gov);
            const baseFee = await govContract.baseFee();
            console.log(`- Gov BaseFee: ${ethers.formatEther(baseFee)} ETH`);
        }
    } catch (e) {
        console.log("Failed to read Pool/Treasury state.");
    }

    const Alice = "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384";
    console.log(`\nChecking Alice (${Alice}) approvals:`);
    const daiAddr = "0x6B175474E89094C44Da98b954EedeAC495271d0F";
    const dai = await ethers.getContractAt("IERC20", daiAddr);
    const allowance = await dai.allowance(Alice, poolState.address);
    console.log(`- DAI Allowance to Pool: ${ethers.formatEther(allowance)}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
