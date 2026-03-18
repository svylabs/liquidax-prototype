import { ethers } from "hardhat";

function hexToString(hex: string) {
    let str = "";
    for (let i = 0; i < hex.length; i += 2) {
        const charCode = parseInt(hex.substring(i, 2), 16);
        if (charCode >= 32 && charCode <= 126) {
            str += String.fromCharCode(charCode);
        }
    }
    return str;
}

async function main() {
    const from = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const to = "0x3e6f8db28Fb514044D5EA527f48847B1A484373D";
    const data = "0xb5eb7360000000000000000000000000c4bf01be4ef2398c7510cb40fbffcde42287f9c000000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000000000";

    console.log("Tracing call from", from, "to", to);

    try {
        const trace = await ethers.provider.send("debug_traceCall", [
            {
                from,
                to,
                data,
                gas: "0x4C4B40" // 5M
            },
            "latest",
            {
                disableMemory: false,
                disableStack: false,
                disableStorage: true
            }
        ]);

        console.log("Trace received. Analyzing logs...");

        if (trace.structLogs) {
            for (const logItem of trace.structLogs) {
                if (logItem.op.startsWith("LOG")) {
                    const stack = logItem.stack;
                    const memory = logItem.memory;

                    if (!stack || stack.length < 2) continue;

                    const memOffset = parseInt(stack[stack.length - 1], 16);
                    const memLen = parseInt(stack[stack.length - 2], 16);

                    if (memLen > 0 && memory) {
                        const fullMemory = memory.join("");
                        const dataHex = fullMemory.substring(memOffset * 2, (memOffset + memLen) * 2);
                        const decoded = hexToString(dataHex);
                        if (decoded.length > 3) {
                            console.log(`[LOG at PC ${logItem.pc}] ${decoded.trim()}`);
                        }
                    }
                }
            }

            console.log("\nLast 20 opcodes:");
            const lastLogs = trace.structLogs.slice(-20);
            for (const l of lastLogs) {
                console.log(`${l.pc.toString().padStart(6, " ")}: ${l.op.padEnd(10, " ")} ${l.reason || ""} ${l.error || ""}`);
            }
        } else {
            console.log("No structLogs found in trace.");
        }

        if (trace.failed) {
            console.log("\nCall FAILED.");
            console.log("Return value:", trace.returnValue);
        } else {
            console.log("\nCall SUCCEEDED in trace.");
        }

    } catch (e: any) {
        console.error("Tracing failed:", e.message);
    }
}

main().catch(console.error);
