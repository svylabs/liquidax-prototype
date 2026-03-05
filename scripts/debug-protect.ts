import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/gastank-v1.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));

    const loanName = "loan_G";
    const loan = scenario.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr;
    const cdpId = Number(loan.cdpId);

    const cdpManagerAddr = "0x5ef30b9986345249bc32d8928B7ee64DE9435E39";
    const manager = await ethers.getContractAt(["function urns(uint256) view returns (address)", "function ilks(uint256) view returns (bytes32)"], cdpManagerAddr);
    const urn = await manager.urns(cdpId);
    const ilk = await manager.ilks(cdpId);

    const vatAddr = "0x35D1b3F3D7966A1DFe207aa4514C12a259A0492B";
    const vat = await ethers.getContractAt([
        "function urns(bytes32,address) view returns (uint256 ink, uint256 art)",
        "function ilks(bytes32) view returns (uint256 Art, uint256 rate, uint256 spot, uint256 line, uint256 dust)"
    ], vatAddr);

    const { ink, art } = await vat.urns(ilk, urn);
    const { rate, dust } = await vat.ilks(ilk);

    console.log(`Vault State:`);
    console.log(`- Ink: ${ethers.formatUnits(ink, 18)} ETH`);
    console.log(`- Art: ${ethers.formatUnits(art, 18)} (Shares)`);
    console.log(`- Rate: ${ethers.formatUnits(rate, 27)}`);
    console.log(`- Exact Debt (DAI): ${ethers.formatUnits(art * rate, 45)}`);
    console.log(`- Dust Limit: ${ethers.formatUnits(dust, 45)} DAI`);

    const daiAddr = "0x6b175474e89094c44da98b954eedeac495271d0f";
    const dai = await ethers.getContractAt(["function balanceOf(address) view returns (uint256)"], daiAddr);
    const bufferBal = await dai.balanceOf(bufferAddr);
    console.log(`- Buffer Balance: ${ethers.formatEther(bufferBal)} DAI`);

    const Bot = "0x2Fa55c4CD4BD760f0d8155b05a86E93237D1423e";
    const signer = await ethers.getImpersonatedSigner(Bot);

    const buffer = await ethers.getContractAt("MakerProtectionContract", bufferAddr, signer);

    console.log("\nSimulating protect()...");
    try {
        await buffer.protect.staticCall();
        console.log("Static call to protect() succeeded!");
    } catch (e: any) {
        console.log("Static call to protect() failed!");
        if (e.data) {
            // Try decoding common Maker errors
            if (e.data.includes("5661742f64757374")) {
                console.log("Error: Vat/dust (Debt below dust limit)");
            } else {
                console.log(`Revert Data: ${e.data}`);
            }
        } else {
            console.log(`Error Message: ${e.message}`);
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
