import { ethers } from "hardhat";
import { getWallet, parseArgs, log, loadScenario, updateScenarioActor, getActor } from "./actor-utils";
import {
    MCD_VAT,
    MCD_SPOTTER,
    CDP_MANAGER,
    MCD_JOIN_ETH_A,
    WETH
} from "../../test/addresses";

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "deploy-protection": async (args: string[]) => {
        const params = parseArgs(args);
        const borrowerName = params.borrower;
        const botName = params.bot || params.actor;
        const targetRatio = params.ratio || "200";
        const scenarioPath = params.scenario;

        if (!borrowerName || !scenarioPath) {
            throw new Error("Missing borrower name or scenario path: --borrower <name> --scenario <path>");
        }

        // 1. Get borrower and bot info from scenario
        const scenario = loadScenario(scenarioPath);
        const borrower = getActor(scenario, borrowerName);
        if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

        const cdpId = borrower.state.cdpId;
        if (!cdpId || cdpId === "TBD") {
            throw new Error(`Borrower ${borrowerName} does not have a valid cdpId in scenario`);
        }

        let botWallet;
        if (botName) {
            const botActor = getActor(scenario, botName);
            if (botActor) {
                botWallet = await getWallet(botActor.privateKey);
                log.info(`Using bot wallet: ${botName} (${botActor.address})`);
            } else {
                log.info(`Bot ${botName} not found in scenario, using default wallet.`);
                botWallet = await getWallet();
            }
        } else {
            botWallet = await getWallet();
        }

        // 2. Deploy ProtectionContract
        log.info(`Deploying ProtectionContract for borrower ${borrowerName} (CDP: ${cdpId})...`);

        const ProtectionFactory = await ethers.getContractFactory("ProtectionContract", botWallet);
        const protection = await ProtectionFactory.deploy(
            borrower.address,
            MCD_VAT,
            MCD_SPOTTER,
            CDP_MANAGER,
            MCD_JOIN_ETH_A,
            WETH,
            cdpId,
            targetRatio
        );
        await protection.waitForDeployment();
        const protectionAddr = await protection.getAddress();

        log.success(`ProtectionContract deployed at: ${protectionAddr} by bot ${botName || "default"}`);

        // 3. Update borrower state
        updateScenarioActor(scenarioPath, borrowerName, (actor) => {
            actor.state.protectionAddr = protectionAddr;
            actor.state.targetRatio = targetRatio;
        });

        return {
            protectionAddr,
            bot: botName || "default",
            borrower: borrowerName,
            cdpId,
            targetRatio,
            txHash: protection.deploymentTransaction()?.hash
        };
    }
};
