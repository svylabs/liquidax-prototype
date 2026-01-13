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
        let key: string | undefined;
        let value: string | undefined;

        if (args[i].startsWith("--")) {
            key = args[i].substring(2);
            value = args[i + 1];
            if (value && !value.startsWith("--")) {
                params[key] = value;
                i++;
            } else {
                params[key] = "true";
            }
        } else {
            // Try to treat as key-value pair if it's not a known flag format
            key = args[i];
            value = args[i + 1];
            if (value) {
                params[key] = value;
                i++;
            } else {
                params[key] = "true";
            }
        }
    }
    return params;
}

export const log = {
    info: (msg: string) => console.log(`[INFO] ${msg}`),
    error: (msg: string) => console.error(`[ERROR] ${msg}`),
    success: (msg: string) => console.log(`[SUCCESS] ${msg}`),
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
