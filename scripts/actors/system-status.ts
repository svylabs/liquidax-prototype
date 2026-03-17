import { ethers } from "hardhat";
import { loadScenario, log, getActor, getWallet } from "./actor-utils";
import { IERC20_ABI } from "../../test/abis";

interface SystemStatusArgs {
    scenario: string;
}

export async function systemStatus(params: SystemStatusArgs) {
    const { scenario: scenarioPath } = params;
    const scenario = loadScenario(scenarioPath);

    log.info(`--- System Status Report (${scenarioPath}) ---`);

    // 1. Governance & Treasury
    const govAddr = scenario.system?.governance;
    const treasuryAddr = scenario.system?.treasury;

    if (govAddr) {
        const code = await ethers.provider.getCode(govAddr);
        if (code === "0x") {
            log.info(`\n[Governance] at ${govAddr} - ! NOT DEPLOYED (Bytecode is 0x)`);
        } else {
            log.info(`\n[Governance] at ${govAddr}`);
            const gov = await ethers.getContractAt("ProtocolGovernance", govAddr);
            try {
                const baseFee = await gov.baseFee();
                const rate = await gov.durationFeeRate();
                log.info(`- Base Fee: ${ethers.formatEther(baseFee)} ETH`);
                log.info(`- Fee Rate: ${ethers.formatUnits(rate, 18)} ETH/s`);
            } catch (e) {
                log.info(`- Error reading governance data. Contract may have wrong interface.`);
            }
        }
    }

    if (treasuryAddr) {
        const code = await ethers.provider.getCode(treasuryAddr);
        if (code === "0x") {
            log.info(`\n[Treasury] at ${treasuryAddr} - ! NOT DEPLOYED`);
        } else {
            log.info(`\n[Treasury] at ${treasuryAddr}`);
            const ethBal = await ethers.provider.getBalance(treasuryAddr);
            log.info(`- Balance: ${ethers.formatEther(ethBal)} ETH`);
        }
    }

    // 2. Pools
    const pools = scenario.system?.pools || scenario.parameters?.pools || {};
    if (Object.keys(pools).length > 0) {
        log.info(`\n[Pools]`);
        for (const [name, addr] of Object.entries(pools)) {
            const poolAddr = typeof addr === "string" ? addr : (addr as any).address;
            const code = await ethers.provider.getCode(poolAddr);
            if (code === "0x") {
                log.info(`- ${name} (${poolAddr}): ! NOT DEPLOYED`);
                continue;
            }
            const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr);
            try {
                const assetAddr = await pool.asset();
                const asset = await ethers.getContractAt(IERC20_ABI, assetAddr);
                const symbol = await asset.symbol();
                const totalAssets = await pool.totalAssets();
                const usedAssets = await pool.deployedFunds();
                const utilization = totalAssets > 0n ? (usedAssets * 100n) / totalAssets : 0n;

                log.info(`- ${name} (${poolAddr}):`);
                log.info(`  - Asset: ${symbol}`);
                log.info(`  - Total Liquidity: ${ethers.formatEther(totalAssets)} ${symbol}`);
                log.info(`  - Active Leases: ${ethers.formatEther(usedAssets)} ${symbol}`);
                log.info(`  - Utilization: ${utilization.toString()}%`);
            } catch (e) {
                log.info(`- ${name} (${poolAddr}): Error reading data`);
            }
        }
    }

    // 3. GhostBuffers
    const gbufrs = scenario.parameters?.gbufrs || {};
    if (Object.keys(gbufrs).length > 0) {
        log.info(`\n[GhostBuffers]`);
        for (const [name, data] of Object.entries(gbufrs)) {
            const gbufrAddr = (data as any).address || (typeof data === "string" ? data : null);
            if (!gbufrAddr) continue;
            const code = await ethers.provider.getCode(gbufrAddr);
            if (code === "0x") {
                log.info(`- ${name} (${gbufrAddr}): ! NOT DEPLOYED`);
                continue;
            }
            const gbufr = await ethers.getContractAt("GhostBuffer", gbufrAddr);
            try {
                const totalBuffer = await gbufr.totalBuffer();
                const totalUsed = await gbufr.totalUsed();
                const active = await gbufr.isActivated();
                const expired = await gbufr.isExpired();

                log.info(`- ${name} (${gbufrAddr}):`);
                log.info(`  - Status: ${active ? (expired ? "Expired" : "Active") : "Funding"}`);
                log.info(`  - Capital: ${ethers.formatEther(totalUsed)} / ${ethers.formatEther(totalBuffer)}`);
            } catch (e) {
                log.info(`- ${name} (${gbufrAddr}): Error reading data`);
            }
        }
    }

    log.info(`\n--- End of Report ---`);
}

export const actions: Record<string, (args: any) => Promise<any>> = {
    "system-status": async (args: any) => {
        return systemStatus(args);
    }
};
