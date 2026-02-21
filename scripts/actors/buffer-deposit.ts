import { getWallet, log, loadScenario, getActor } from "./actor-utils";
import { IERC20_ABI } from "../../test/abis";

interface BufferDepositArgs {
    actor?: string;    // The signer (Subject)
    borrower: string;  // The vault owner (Object)
    amount: string;
    scenario: string;
}

/**
 * Consolidates deposit logic for the Ghost Buffer.
 * Can be called by the borrower themselves or an underwriter.
 */
export async function depositIntoBuffer(params: BufferDepositArgs) {
    const { ethers } = require("hardhat");
    const { actor: signerName, borrower: borrowerName, amount, scenario: scenarioPath } = params;

    if (!borrowerName || !amount || !scenarioPath) {
        throw new Error("Missing arguments: borrower, amount, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Borrower ${borrowerName} does not have a protection contract (peglock) deployed`);

    // Determine signer: if --actor is provided, use that; otherwise use the borrower themselves; otherwise default wallet
    let signer;
    if (signerName) {
        const actor = getActor(scenario, signerName);
        if (!actor) throw new Error(`Signer actor ${signerName} not found in scenario`);
        signer = await getWallet(actor.privateKey);
    } else {
        // Default to borrower if no actor passed
        signer = await getWallet(borrower.privateKey);
    }

    log.info(`${signerName || borrowerName} depositing ${amount} units of asset to Ghost Buffer for ${borrowerName} (Peglock: ${protectionAddr})...`);

    const protection = await ethers.getContractAt([
        "function deposit(uint256 amount) external",
        "function asset() view returns (address)"
    ], protectionAddr, signer);

    const assetAddr = await (protection as any).asset();
    const asset = await ethers.getContractAt(IERC20_ABI, assetAddr, signer);
    const depositAmount = ethers.parseEther(amount);

    log.info(`Approving ${amount} units of asset...`);
    await (await asset.approve(protectionAddr, depositAmount)).wait();

    const tx = await (protection as any).deposit(depositAmount);
    await tx.wait();

    log.success(`Successfully deposited ${amount} units of asset to Ghost Buffer for ${borrowerName}`);

    return {
        signer: signerName || borrowerName,
        borrower: borrowerName,
        protectionAddr,
        amountSent: amount,
        txHash: tx.hash
    };
}
