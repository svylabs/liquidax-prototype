import { ethers } from "hardhat";
import * as dotenv from "dotenv";

import * as fs from "fs";
import * as path from "path";

dotenv.config();

export async function getWallet(privateKey?: string) {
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

export interface Scenario {
    name: string;
    actors: ActorData[];
    parameters: Record<string, any>;
}

export function loadScenario(scenarioPath: string): Scenario {
    const fullPath = path.isAbsolute(scenarioPath) ? scenarioPath : path.join(process.cwd(), scenarioPath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Scenario file not found: ${scenarioPath}`);
    }
    return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

export function saveScenario(scenarioPath: string, scenario: Scenario) {
    const fullPath = path.isAbsolute(scenarioPath) ? scenarioPath : path.join(process.cwd(), scenarioPath);
    fs.writeFileSync(fullPath, JSON.stringify(scenario, null, 2));
}

export function getActor(scenario: Scenario, actorName: string): ActorData | undefined {
    return scenario.actors.find(a => a.name === actorName);
}

export function updateScenarioActor(scenarioPath: string, actorName: string, updateFn: (actor: ActorData) => void) {
    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);
    updateFn(actor);
    saveScenario(scenarioPath, scenario);
}
