import { ethers } from "hardhat";
import fs from "fs";

async function main() {
    const txHash = "0x155290a634700ebb8fec7f8fbd8408a6e3060a51e5da941929767b7dd898dd3c";

    // We can simulate the trace using debug_traceTransaction
    const trace = await ethers.provider.send("debug_traceTransaction", [txHash, { disableMemory: true, disableStack: false, disableStorage: true }]);

    fs.writeFileSync("trace_output.json", JSON.stringify(trace, null, 2));
    console.log("Trace written to trace_output.json");
}

main().catch(console.error);
