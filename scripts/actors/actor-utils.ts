import * as dotenv from "dotenv";

import * as fs from "fs";
import * as path from "path";

dotenv.config();

export async function getWallet(privateKey?: string) {
    const { ethers } = require("hardhat");
    const pk = privateKey || process.env.PRIVATE_KEY;
    if (!pk) {
        throw new Error("Private key not found. Provide it or set PRIVATE_KEY in .env");
    }
    return new ethers.Wallet(pk, ethers.provider);
}

export function parseArgs(args: string[]) {
    const params: Record<string, string> = {};

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        if (!arg.startsWith("--")) {
            throw new Error(`Invalid argument format: '${arg}'. All arguments must start with '--' (e.g., --name value).`);
        }

        const key = arg.substring(2);
        const value = args[i + 1];

        // Ensure key is not empty
        if (!key) {
            throw new Error(`Invalid argument: '--'. Missing flag name.`);
        }

        if (value && !value.startsWith("--")) {
            params[key] = value;
            i++;
        } else {
            // Boolean flag (or flag without value)
            params[key] = "true";
        }
    }
    return params;
}

export const log = {
    info: (msg: string) => console.log(`[INFO] ${msg}`),
    error: (msg: string) => console.error(`[ERROR] ${msg}`),
    warn: (msg: string) => console.warn(`[WARNING] ${msg}`),
    success: (msg: string) => console.log(`[SUCCESS] ${msg}`),
    debug: (msg: string) => console.log(`[DEBUG] ${msg}`),
};

export interface ActorData {
    name: string;
    address: string;
    privateKey: string;
    role: string;
    state: Record<string, any>;
}

export interface SequenceEntry {
    timestamp: string;
    actor: string;
    action: string;
    parameters: Record<string, any>;
    status: string;
    error?: string;
    preState: Record<string, any>;
    postState: Record<string, any>;
}

export interface Scenario {
    name: string;
    actors: ActorData[];
    parameters: Record<string, any>;
    sequence: SequenceEntry[];
    system?: Record<string, any>;
}

import { IERC20_ABI } from "../../test/abis";
import { DAI } from "../../test/addresses";

function resolveScenarioPath(scenarioPath: string): string {
    if (path.isAbsolute(scenarioPath)) return scenarioPath;

    // 1. Try exact path from root
    const rootPath = path.join(process.cwd(), scenarioPath);
    if (fs.existsSync(rootPath)) return rootPath;

    // 2. Try in scenarios/
    const scenariosPath = path.join(process.cwd(), "scenarios", scenarioPath);
    return scenariosPath;
}

export function loadScenario(scenarioPath: string): Scenario {
    const fullPath = resolveScenarioPath(scenarioPath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Scenario file not found: ${scenarioPath} (tried ${fullPath})`);
    }
    return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

export function saveScenario(scenarioPath: string, scenario: Scenario) {
    const fullPath = resolveScenarioPath(scenarioPath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(fullPath, JSON.stringify(scenario, null, 2));
}

export function getActor(scenario: Scenario, actorName: string): ActorData | undefined {
    return scenario.actors.find(a => a.name === actorName);
}

export async function captureActorSnapshot(scenarioPath: string, actorName: string) {
    try {
        const scenario = loadScenario(scenarioPath);
        const actor = getActor(scenario, actorName);
        if (!actor) return {};

        const { ethers } = require("hardhat");
        const wallet = await getWallet(actor.privateKey);
        const ethBal = await ethers.provider.getBalance(wallet.address);

        const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);
        let daiBal = BigInt(0);
        try {
            daiBal = await dai.balanceOf(wallet.address);
        } catch (e) { }

        return {
            ethBalance: ethers.formatEther(ethBal),
            daiBalance: ethers.formatEther(daiBal),
            ...actor.state
        };
    } catch (err) {
        return {};
    }
}

export function updateScenarioActor(scenarioPath: string, actorName: string, updateFn: (actor: ActorData) => void) {
    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);
    updateFn(actor);
    saveScenario(scenarioPath, scenario);
}

export function updateScenarioParameter(scenarioPath: string, key: string, value: any) {
    const scenario = loadScenario(scenarioPath);
    scenario.parameters = scenario.parameters || {};
    scenario.parameters[key] = value;
    saveScenario(scenarioPath, scenario);
}

export function updateNamedEntity(scenarioPath: string, section: "loans" | "gbufrs" | "pools", name: string, data: any) {
    const scenario = loadScenario(scenarioPath);
    scenario.parameters = scenario.parameters || {};
    scenario.parameters[section] = scenario.parameters[section] || {};
    scenario.parameters[section][name] = data;
    saveScenario(scenarioPath, scenario);
}

export function recordSequence(
    scenarioPath: string,
    actorName: string,
    actionName: string,
    args: string[],
    status: string,
    preState: any,
    postState: any,
    error?: string
) {
    try {
        const scenario = loadScenario(scenarioPath);
        const params = parseArgs(args);

        scenario.sequence = scenario.sequence || [];
        scenario.sequence.push({
            timestamp: new Date().toISOString(),
            actor: actorName === "system" ? "system" : (params.actor || "Default"),
            action: actionName,
            parameters: params,
            status,
            preState,
            postState,
            ...(error && { error })
        } as any);

        saveScenario(scenarioPath, scenario);
        console.log(`[INFO] Action recorded in scenario sequence (${status}).`);
    } catch (err: any) {
        console.warn(`[WARNING] Failed to record sequence: ${err.message}`);
    }
}
export async function printDebugLogs(receiptOrHash: any) {
    const { ethers } = require("hardhat");

    let logs: any[] = [];

    if (!receiptOrHash) return;

    if (typeof receiptOrHash === "string" || (!receiptOrHash.logs && receiptOrHash.hash)) {
        // It's a hash or a reverted receipt without logs, try to get a trace
        const hash = typeof receiptOrHash === "string" ? receiptOrHash : receiptOrHash.hash;
        try {
            const trace = await ethers.provider.send("debug_traceTransaction", [
                hash,
                { disableMemory: false, disableStack: false, disableStorage: true }
            ]);

            if (trace && trace.structLogs) {
                logs = parseTraceLogs(trace.structLogs);
            }
        } catch (e: any) {
            log.error(`Failed to fetch trace for ${hash}: ${e.message}`);
        }
    } else if (receiptOrHash.logs) {
        logs = receiptOrHash.logs;
    }

    if (logs.length === 0) return;

    const iface = new ethers.Interface([
        "event DebugLog(string message, uint256 value)",
        "event DebugLogAddr(string message, address value)",
        "event DebugLogBytes(string message, bytes data)"
    ]);

    for (const logItem of logs) {
        try {
            // If it's a trace log, it's already a decoded string from parseTraceLogs
            if (typeof logItem === "string") {
                log.debug(`> ${logItem}`);
                continue;
            }

            const parsed = iface.parseLog(logItem);
            if (parsed) {
                const { name, args } = parsed;
                if (name === "DebugLog") {
                    log.debug(`> ${args[0]}${args[1] !== 0n ? ` (value: ${args[1].toString()})` : ""}`);
                } else if (name === "DebugLogAddr") {
                    log.debug(`> ${args[0]} (addr: ${args[1]})`);
                } else if (name === "DebugLogBytes") {
                    log.debug(`> ${args[0]} (data: ${args[2]})`);
                }
            }
        } catch (e) {
            // Not a DebugLog event, ignore
        }
    }
}

function parseTraceLogs(structLogs: any[]): string[] {
    const debugLogs: string[] = [];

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

    for (const logItem of structLogs) {
        if (logItem.op.startsWith("LOG")) {
            const stack = logItem.stack;
            const memory = logItem.memory;

            if (!stack || stack.length < 2) continue;

            // LOGn opcodes: [..., offset, length] are top of stack
            const memOffset = parseInt(stack[stack.length - 1], 16);
            const memLen = parseInt(stack[stack.length - 2], 16);

            if (memLen > 0 && memory) {
                const fullMemory = memory.join("");
                const dataHex = fullMemory.substring(memOffset * 2, (memOffset + memLen) * 2);
                const decoded = hexToString(dataHex);
                // Basic heuristic to skip purely non-textual data
                if (decoded.length > 5) {
                    debugLogs.push(decoded.trim());
                }
            }
        }
    }
    return debugLogs;
}

