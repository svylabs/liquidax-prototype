import { ethers } from "hardhat";

async function main() {
    const treasuryAddr = "0xE26CA6E3e7b014630663dC69Bb5eE878a746b1d5";
    const treasury = await ethers.getContractAt([
        "event FeeCollected(address indexed buffer, uint256 amount, uint256 drops)",
        "event BountyPaid(address indexed buffer, address indexed bot, uint256 amount)"
    ], treasuryAddr);

    const currentBlock = await ethers.provider.getBlockNumber();
    const fromBlock = currentBlock > 9 ? currentBlock - 9 : 0;

    const filter = treasury.filters.FeeCollected();
    const events = await treasury.queryFilter(filter, fromBlock, "latest");

    console.log(`Treasury FeeCollected Events: ${events.length}`);
    for (const event of events) {
        if ("args" in event) {
            console.log(`- Buffer: ${event.args.buffer}, Amount: ${ethers.formatEther(event.args.amount)} ETH, Drops: ${event.args.drops}`);
        }
    }

    const bountyFilter = treasury.filters.BountyPaid();
    const bountyEvents = await treasury.queryFilter(bountyFilter, 0, "latest");
    console.log(`\nTreasury BountyPaid Events: ${bountyEvents.length}`);
    for (const event of bountyEvents) {
        if ("args" in event) {
            console.log(`- Buffer: ${event.args.buffer}, Bot: ${event.args.bot}, Amount: ${ethers.formatEther(event.args.amount)} ETH`);
        }
    }
}

main().catch(console.error);
