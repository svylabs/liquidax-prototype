import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/gastank-v1.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));

    const loanName = "loan_G";
    const loan = scenario.parameters.loans[loanName];
    const bufferAddr = loan.protectionAddr;
    const cdpId = loan.cdpId;
    const Alice = "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384";

    console.log(`Force reclaiming CDP ${cdpId} from ${bufferAddr} to ${Alice}...`);

    const cdpManagerAddr = "0x5ef30b9986345249bc32d8928B7ee64DE9435E39";

    // Impersonate the Buffer contract
    const bufferSigner = await ethers.getImpersonatedSigner(bufferAddr);

    // Fund buffer with ETH for gas using setBalance
    await ethers.provider.send("hardhat_setBalance", [
        bufferAddr,
        "0xDE0B6B3A7640000" // 1 ETH in hex
    ]);

    const cdpManager = await ethers.getContractAt([
        "function give(uint256,address) external"
    ], cdpManagerAddr, bufferSigner);

    const tx = await cdpManager.give(cdpId, Alice);
    await tx.wait();

    console.log("Success! Alice now owns the vault.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
