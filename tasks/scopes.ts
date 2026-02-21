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
const morphoScope = scope("morpho", "Manage Morpho Blue positions and protection");
const aaveScope = scope("aave", "Manage Aave V3 positions and protection");
const compoundScope = scope("compound", "Manage Compound III positions and protection");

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

peglockScope.task("check", "Check Health Factor for a protected vault")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { checkHf } = require("../scripts/actors/bot");
        await checkHf(taskArgs);
    });

peglockScope.task("deploy", "Deploy a MakerProtectionContract (Peglock) for a vault")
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

// --- Morpho Scope ---

morphoScope.task("open", "Open a new Morpho Blue position")
    .addParam("actor", "Borrower name")
    .addOptionalParam("collateral", "cbETH amount", "10")
    .addOptionalParam("debt", "USDC amount", "20000")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { openMorphoPosition } = require("../scripts/actors/morpho-sim");
        await openMorphoPosition(taskArgs);
    });

morphoScope.task("introspect", "Check Morpho position health")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { introspectMorphoLoan } = require("../scripts/actors/morpho-sim");
        await introspectMorphoLoan(taskArgs);
    });

morphoScope.task("deploy", "Deploy Morpho protection contract")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("targetHf", "Target Health Factor", "1.1")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { deployMorphoProtection } = require("../scripts/actors/morpho-sim");
        await deployMorphoProtection(taskArgs);
    });

morphoScope.task("execute", "Execute Morpho protection (rescue)")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { topupMorpho } = require("../scripts/actors/morpho-sim");
        await topupMorpho(taskArgs);
    });

// --- Aave Scope ---

aaveScope.task("open", "Open a new Aave V3 position")
    .addParam("actor", "Borrower name")
    .addOptionalParam("collateral", "WETH amount", "10")
    .addOptionalParam("debt", "Debt amount (simulated)", "15000")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { openAavePosition } = require("../scripts/actors/aave-sim");
        await openAavePosition(taskArgs);
    });

aaveScope.task("introspect", "Check Aave position health")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { introspectAaveLoan } = require("../scripts/actors/aave-sim");
        await introspectAaveLoan(taskArgs);
    });

aaveScope.task("deploy", "Deploy Aave protection contract")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("targetHf", "Target Health Factor", "1.2")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { deployAaveProtection } = require("../scripts/actors/aave-sim");
        await deployAaveProtection(taskArgs);
    });

aaveScope.task("execute", "Execute Aave protection (rescue)")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { topupAave } = require("../scripts/actors/aave-sim");
        await topupAave(taskArgs);
    });

// --- Compound Scope ---

compoundScope.task("open", "Open a new Compound III position")
    .addParam("actor", "Borrower name")
    .addOptionalParam("collateral", "WETH amount", "10")
    .addOptionalParam("debt", "Debt amount (simulated)", "15000")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { openCompoundPosition } = require("../scripts/actors/compound-sim");
        await openCompoundPosition(taskArgs);
    });

compoundScope.task("introspect", "Check Compound position health")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { introspectCompoundLoan } = require("../scripts/actors/compound-sim");
        await introspectCompoundLoan(taskArgs);
    });

compoundScope.task("deploy", "Deploy Compound protection contract")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("targetHf", "Target Health Factor", "1.1")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { deployCompoundProtection } = require("../scripts/actors/compound-sim");
        await deployCompoundProtection(taskArgs);
    });

compoundScope.task("execute", "Execute Compound protection (rescue)")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { topupCompound } = require("../scripts/actors/compound-sim");
        await topupCompound(taskArgs);
    });
