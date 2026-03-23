import { ethers } from "hardhat";

async function main() {
    const txHash = "0x3263ca71150ef46042f02a75eea40abe451c51672b2cee3d19f09a3c69017d47";
    console.log(`Tracing Tx: ${txHash}`);
    
    // Hardhat supports debug_traceTransaction
    try {
        const trace = await ethers.provider.send("debug_traceTransaction", [
            txHash,
            { tracer: "callTracer" }
        ]);
        
        console.log("Trace retrieved.");
        fs.writeFileSync("trace_call.json", JSON.stringify(trace, null, 2));
        console.log("Call trace written to trace_call.json");
    } catch (e) {
        console.error("Failed to trace:", e);
    }
}

import * as fs from "fs";
main().catch(console.error);
