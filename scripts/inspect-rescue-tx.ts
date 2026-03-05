import { ethers } from "hardhat";

async function main() {
    const txHash = "0x99e7cb34b84fe20ea8fa3b215e98d535ae25e8de873f5ddf5619f4c52122cef6";
    const receipt = await ethers.provider.getTransactionReceipt(txHash);
    if (!receipt) throw new Error("Receipt not found");

    console.log(`Transaction Status: ${receipt.status === 1 ? "SUCCESS" : "FAILED"}`);
    console.log(`Logs: ${receipt.logs.length}`);

    const bufferAbi = [
        "event RescueExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount)",
        "event Injected(uint256 amount)",
        "event DebtRepaid(uint256 amount)",
        "event DebugPay(address indexed caller, address indexed treasury, uint256 amount, uint256 balance)"
    ];
    const bufferIface = new ethers.Interface(bufferAbi);

    const treasuryAbi = [
        "event BountyPaid(address indexed bot, uint256 amount, uint256 remainingBounty)"
    ];
    const treasuryIface = new ethers.Interface(treasuryAbi);

    for (const log of receipt.logs) {
        try {
            const parsed = bufferIface.parseLog(log as any);
            console.log(`Buffer Event: ${parsed?.name}`, parsed?.args);
        } catch (e) { }

        try {
            const parsed = treasuryIface.parseLog(log as any);
            console.log(`Treasury Event: ${parsed?.name}`, parsed?.args);
        } catch (e) { }
    }
}

main().catch(console.error);
