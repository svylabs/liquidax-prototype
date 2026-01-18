import { scope, task } from "hardhat/config";
import { createActor } from "../scripts/actors/system";
import { openVault, checkBalance, protectVault } from "../scripts/actors/borrower";
import { deployProtection, topup, computeTopup } from "../scripts/actors/bot";
import { updatePrice } from "../scripts/actors/oracle";
import { introspectLoan } from "../scripts/actors/loan-introspect";
import { depositIntoBuffer } from "../scripts/actors/buffer-deposit";

// --- Scopes ---

const actorScope = scope("actor", "Manage Liquidax identities and wallets");
const loanScope = scope("loan", "Manage MakerDAO Vaults and debt positions");
const peglockScope = scope("peglock", "Manage individual vault protection (Sentinel infrastructure)");
const bufferScope = scope("buffer", "Manage liquidity in the Ghost Buffer");
const oracleScope = scope("oracle", "Manage market data and price feeds");
const dataScope = scope("data", "Manage and analyze blockchain data");

// --- Data Scope ---

dataScope.task("sync", "Synchronize Maker Vault data to local SQLite")
    .addOptionalParam("limit", "Limit number of CDPs to sync", "0")
    .addOptionalParam("blocks", "Number of blocks to scan back for topups", "2000")
    .setAction(async (taskArgs) => {
        const { syncData } = require("../scripts/data/sync");
        await syncData({
            limit: taskArgs.limit !== "0" ? Number(taskArgs.limit) : undefined,
            blocks: Number(taskArgs.blocks)
        });
    });

dataScope.task("dump", "Dump synchronized Maker data from SQLite")
    .setAction(async () => {
        const { dumpData } = require("../scripts/data/dump");
        await dumpData();
    });

dataScope.task("validate", "Validate synced SQLite data against blockchain state")
    .setAction(async () => {
        const { validateData } = require("../scripts/data/validate");
        await validateData();
    });

// --- Actor Scope ---

actorScope.task("create", "Create a new actor identity (wallet)")
    .addParam("name", "Name of the actor")
    .addOptionalParam("role", "Role of the actor (borrower, bot, underwriter)", "borrower")
    .addOptionalParam("funding", "Amount of ETH to fund", "1.0")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await createActor(taskArgs);
    });

actorScope.task("check", "Check ETH and DAI balances of an actor")
    .addOptionalParam("actor", "Actor name in scenario")
    .addOptionalParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await checkBalance(taskArgs);
    });

// --- Loan Scope ---

loanScope.task("open", "Open a new MakerDAO Vault (Loan)")
    .addOptionalParam("eth", "Amount of ETH to deposit", "1.0")
    .addOptionalParam("dai", "Amount of DAI to draw", "100")
    .addOptionalParam("actor", "Actor name (signer)")
    .addOptionalParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await openVault(taskArgs);
    });

loanScope.task("introspect", "Comprehensive health and state report of a loan")
    .addParam("borrower", "Name of the borrower")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await introspectLoan(taskArgs);
    });

loanScope.task("peglock", "Activate protection (peglock) for a vault")
    .addParam("actor", "Borrower name (signer/owner)")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        // Re-using protectVault from borrower.ts
        await protectVault(taskArgs);
    });

// --- Peglock Scope (Infrastructure) ---

peglockScope.task("deploy", "Deploy a Protection Contract (Peglock) infrastructure for a vault")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("ratio", "Target collateral ratio", "200")
    .addOptionalParam("actor", "Bot signer name (optional)")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await deployProtection(taskArgs);
    });

peglockScope.task("compute", "Calculate ETH needed for vault restoration")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await computeTopup(taskArgs);
    });

peglockScope.task("execute", "Trigger a top-up (rescue) transaction")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("actor", "Bot signer name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await topup(taskArgs);
    });

// --- Buffer Scope ---

bufferScope.task("deposit", "Deposit ETH into the Ghost Buffer (for rescue liquidity)")
    .addOptionalParam("actor", "Signer name (defaults to borrower)")
    .addParam("borrower", "Vault owner's name")
    .addParam("amount", "Amount of ETH to deposit")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await depositIntoBuffer(taskArgs);
    });

// --- Oracle Scope ---

oracleScope.task("update", "Simulate market price changes")
    .addOptionalParam("price", "Absolute target price")
    .addOptionalParam("drop", "Percentage drop")
    .addOptionalParam("increase", "Percentage increase")
    .addOptionalParam("scenario", "Path to scenario JSON file (for recording)")
    .setAction(async (taskArgs) => {
        await updatePrice(taskArgs);
    });
