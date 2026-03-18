import { ethers } from "hardhat";
import fs from "fs";

// Console log signature in hex (from Hardhat/Solidity)
const CONSOLE_LOG_SIGNATURE = "41ed8540";

function hexToString(hex: string) {
    let str = "";
    for (let i = 0; i < hex.length; i += 2) {
        const charCode = parseInt(hex.substr(i, 2), 16);
        if (charCode >= 32 && charCode <= 126) {
            str += String.fromCharCode(charCode);
        }
    }
    return str;
}

async function main() {
    const scenariosDir = "scenarios";
    const files = fs.readdirSync(scenariosDir).filter(f => f.startsWith("run-scenario-1-") && f.endsWith(".json"));
    if (files.length === 0) throw new Error("No scenario files found");
    files.sort().reverse();
    const scenarioPath = `${scenariosDir}/${files[0]}`;
    console.log("Using scenario:", scenarioPath);

    const data = JSON.parse(fs.readFileSync(scenarioPath, "utf-8"));
    const loanName = "loan_S1";
    const loan = data.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr;
    const strategyAddr = data.system.strategies["SimpleDiscountRecoveryStrategy"];

    const botAddr = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const mpc = await ethers.getContractAt("MakerProtectionContract", bufferAddr);

    const txData = mpc.interface.encodeFunctionData("emergencyExit", [strategyAddr, "0x"]);

    console.log("Tracing call...");
    try {
        const trace = await ethers.provider.send("debug_traceCall", [
            {
                from: botAddr,
                to: bufferAddr,
                data: txData,
                gas: "0x4C4B40" // 5M
            },
            "latest",
            {
                disableMemory: false, // Need memory for some log extractions
                disableStack: false,
                disableStorage: true
            }
        ]);

        console.log("Trace result received.");

        // Logic to extract console.log strings from LOG opcodes
        const logs = trace.structLogs.filter((l: any) => l.op.startsWith("LOG"));
        console.log("--- CONTRACT LOGS ---");
        for (const logItem of logs) {
            // Logs usually have data in memory pointed to by stack
            // But Hardhat's LOG opcodes in debug_traceCall often just have the data field
            if (logItem.data) {
                const cleanData = logItem.data.replace(/^0x/, "");
                const str = hexToString(cleanData);
                if (str) console.log(">", str.trim());
            }
        }
        console.log("---------------------");

        if (trace.failed) {
            console.log("Call FAILED.");
            console.log("Return value:", trace.returnValue);
            console.log("Last opcodes:");
            console.log(trace.structLogs.slice(-10).map((l: any) => `${l.pc}: ${l.op}`).join("\n"));
        } else {
            console.log("Call SUCCEEDED in trace.");
        }
    } catch (e: any) {
        console.error("Tracing failed:", e.message);
    }
}

main().catch(console.error);
