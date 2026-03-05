import { ethers } from "hardhat";
import { readFileSync } from "fs";

async function main() {
    const scenarioPath = "scenarios/gastank-v1.json";
    const scenario = JSON.parse(readFileSync(scenarioPath, "utf-8"));

    const cdpId = 32080;
    const AliceAdv = "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384";
    const bufferAddr = "0xd1217B047b75799361fe0FaEf41CABCd02b0b327";
    const cdpManagerAddr = "0x5ef30b9986345249bc32d8928B7ee64DE9435E39";

    const signer = await ethers.getImpersonatedSigner(AliceAdv);
    const manager = await ethers.getContractAt([
        "function give(uint256,address) external"
    ], cdpManagerAddr, signer);

    console.log(`Simulating give(${cdpId}, ${bufferAddr}) from Alice...`);
    try {
        await manager.give.staticCall(cdpId, bufferAddr);
        console.log("Static call succeeded!");
    } catch (e: any) {
        console.log("Static call failed!");
        if (e.data) {
            console.log(`Revert Data: ${e.data}`);
        } else {
            console.log(`Error Message: ${e.message}`);
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
