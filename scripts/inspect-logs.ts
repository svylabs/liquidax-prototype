import { ethers } from "hardhat";

async function main() {
    const txHash = "0xde1f40d8ab86ccb406522cf7bed161151d6b7fc141a0d5a5e5f990693e141b13";
    console.log(`Inspecting Tx: ${txHash}`);
    const receipt = await ethers.provider.getTransactionReceipt(txHash);
    if (!receipt) {
        console.log("Receipt not found!");
        return;
    }
    console.log(`Status: ${receipt.status}`);
    console.log(`Logs count: ${receipt.logs.length}`);
    
    const iface = new ethers.Interface([
        "event DebugLog(string message, uint256 value)",
        "event DebugLogBytes(string message, bytes data)",
        "event DebugLogAddr(string message, address value)"
    ]);

    for (const log of receipt.logs) {
        try {
            const parsed = iface.parseLog(log);
            if (parsed) {
                console.log(`Event: ${parsed.name}`, parsed.args);
            }
        } catch (e) {}
    }
}

main().catch(console.error);
