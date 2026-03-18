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
export function printDebugLogs(receipt: any) {
    const { ethers } = require("hardhat");
    const iface = new ethers.Interface([
        "event DebugLog(string message, uint256 value)",
        "event DebugLogAddr(string message, address value)",
        "event DebugLogBytes(string message, bytes data)"
    ]);

    for (const l of receipt.logs) {
        try {
            const parsed = iface.parseLog(l);
            if (parsed?.name === "DebugLog") {
                log.debug(`> ${parsed.args.message}${parsed.args.value !== 0n ? ` (value: ${parsed.args.value.toString()})` : ""}`);
            } else if (parsed?.name === "DebugLogAddr") {
                log.debug(`> ${parsed.args.message} (addr: ${parsed.args.value})`);
            } else if (parsed?.name === "DebugLogBytes") {
                log.debug(`> ${parsed.args.message} (data: ${parsed.args.data})`);
            }
        } catch (e) {
            // Ignore logs that don't match the interface
        }
    }
}

