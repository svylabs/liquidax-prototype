import { ethers } from "hardhat";
import * as dotenv from "dotenv";

dotenv.config();

export async function getWallet() {
    const privateKey = process.env.PRIVATE_KEY;
    if (!privateKey) {
        throw new Error("PRIVATE_KEY not found in .env");
    }
    return new ethers.Wallet(privateKey, ethers.provider);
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
