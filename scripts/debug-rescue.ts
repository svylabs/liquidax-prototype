import { ethers } from "hardhat";
import * as fs from "fs";

async function main() {
    const scenarioPath = "scenarios/scenario-3-refined.json";
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

    // Target loan_S3 specifically
    let loanName = "loan_S3";
    let loan: any = scenario.parameters.loans[loanName];

    if (!loan) {
        console.log(`Loan ${loanName} not found in scenario. Finding first protected...`);
        for (const [name, l] of Object.entries(scenario.parameters.loans)) {
            if ((l as any).isProtected) {
                loanName = name;
                loan = l;
                break;
            }
        }
    }

    if (!loan) {
        console.log("No protected loan found in scenario. Path:", scenarioPath);
        return;
    }

    const protectionAddr = loan.protectionAddr;
    const botName = loan.bot || 'Bot_S4'; // Fallback
    const bot = scenario.actors.find((a: any) => a.name === botName || a.role === 'bot');
    const wallet = new ethers.Wallet(bot.privateKey, ethers.provider);

    console.log(`--- Debugging Protection ---`);
    console.log(`Loan: ${loanName} (CDP: ${loan.cdpId})`);
    console.log(`Protection: ${protectionAddr}`);
    console.log(`Bot/Wallet: ${wallet.address}`);
    console.log(`Balance: ${ethers.formatEther(await ethers.provider.getBalance(wallet.address))} ETH`);

    const protection = await ethers.getContractAt([
        "function protect() external",
        "function test() external pure",
        "function getHealthFactor() view returns (uint256)",
        "function totalBuffer() view returns (uint256)",
        "function totalUsed() view returns (uint256)",
        "function isActivated() view returns (bool)",
        "function strategy() view returns (uint8)",
        "function mechanism() view returns (uint8)",
        "function targetAmount() view returns (uint256)",
        "function asset() view returns (address)",
        "function cdpId() view returns (uint256)",
        "function borrower() view returns (address)",
        "function targetHF() view returns (uint256)",
        "function daiJoin() view returns (address)",
        "function vat() view returns (address)",
        "function spotter() view returns (address)",
        "function cdpManager() view returns (address)"
    ], protectionAddr, wallet);

    console.log(`--- Protection State ---`);
    console.log(`DaiJoin: ${await protection.daiJoin()}`);
    console.log(`Vat: ${await protection.vat()}`);
    console.log(`Spotter: ${await protection.spotter()}`);
    console.log(`CdpManager: ${await protection.cdpManager()}`);

    const cdpId = loan.cdpId;
    const cdpManager = await ethers.getContractAt([
        "function ilks(uint256) view returns (bytes32)",
        "function urns(uint256) view returns (address)"
    ], "0x5ef30b9986345249bc32d8928b7ee64de9435e39");
    const ilk = await cdpManager.ilks(cdpId);
    const urn = await cdpManager.urns(cdpId);
    const vat = await ethers.getContractAt([
        "function urns(bytes32, address) view returns (uint256 ink, uint256 art)",
        "function ilks(bytes32) view returns (uint256 Art, uint256 rate, uint256 spot, uint256 line, uint256 dust)"
    ], "0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b");
    const spotter = await ethers.getContractAt([
        "function ilks(bytes32) view returns (address pip, uint256 mat)",
        "function par() view returns (uint256)"
    ], "0x65C79fcB50Ca1594B025960e539eD7A9a6D434A3");

    const urnData = await vat.urns(ilk, urn);
    const ilkData = await vat.ilks(ilk);
    const spotterIlk = await spotter.ilks(ilk);
    const par = await spotter.par();

    console.log(`--- MakerDAO State Internal ---`);
    console.log(`Ilk: ${ethers.decodeBytes32String(ilk)} (${ilk})`);
    console.log(`Urn: ${urn}`);
    console.log(`Ink: ${urnData.ink}, Art: ${urnData.art}`);
    console.log(`Rate: ${ilkData.rate}, Spot: ${ilkData.spot}`);
    console.log(`Mat: ${spotterIlk.mat}, Par: ${par}`);

    console.log(`HF in Contract: ${ethers.formatEther(await protection.getHealthFactor())}`);
    console.log(`Strategy: ${await protection.strategy()}`);
    console.log(`Mechanism: ${await protection.mechanism()}`);
    const assetAddr = await protection.asset();
    const asset = await ethers.getContractAt("IERC20", assetAddr);
    console.log(`Contract Asset: ${assetAddr}, Balance: ${ethers.formatEther(await asset.balanceOf(protectionAddr))}`);
    console.log(`Buffer: Total=${ethers.formatEther(await protection.totalBuffer())}, Used=${ethers.formatEther(await protection.totalUsed())}, Target=${ethers.formatEther(await protection.targetAmount())}`);
    console.log(`Activated: ${await protection.isActivated()}`);
    console.log(`Contract CDP ID: ${await protection.cdpId()}`);
    console.log(`Contract Borrower: ${await protection.borrower()}`);
    console.log(`Contract Target HF: ${ethers.formatEther(await protection.targetHF())}`);

    try {
        console.log("Simulating price crash to trigger rescue...");

        console.log("Static calling test()...");
        try {
            await protection.test.staticCall();
            console.log("Static call to test() SUCCEEDED (unexpectedly)!");
        } catch (e: any) {
            console.log("Static call to test() failed as expected.");
            if (e.revert) {
                console.log(`Revert reason: ${e.revert.name} (${e.revert.args})`);
            } else if (e.data) {
                console.log(`Revert data: ${e.data}`);
                // Decode manually if TEST_HIT 
                if (e.data.includes("0x08c379a0")) { // Error(string)
                    const decoded = ethers.AbiCoder.defaultAbiCoder().decode(["string"], "0x" + e.data.slice(10));
                    console.log(`Decoded: ${decoded[0]}`);
                }
            } else {
                console.log(e.message);
            }
        }

        console.log("Sending real protect() transaction...");
        const txProtect = await protection.protect({ gasLimit: 5_000_000 });
        console.log(`Tx hash: ${txProtect.hash}`);
        const receipt = await txProtect.wait();
        console.log("Transaction SUCCEEDED!");
    } catch (e: any) {
        console.log("Transaction failed!");
        let data = e.data || (e.error && e.error.data) || (e.info && e.info.error && e.info.error.data);
        if (data) {
            console.log(`Revert data: ${data}`);
            if (data.includes("0x08c379a0")) {
                const decoded = ethers.AbiCoder.defaultAbiCoder().decode(["string"], "0x" + data.slice(10));
                console.log(`Decoded Reason: ${decoded[0]}`);
            }
        } else {
            console.log(e.message || e);
        }
    }
}

main().catch(console.error);
