import { ethers } from "hardhat";

async function main() {
    const cdpId = 32080;
    const cdpManagerAddr = "0x5ef30b9986345249bc32d8928B7ee64DE9435E39";
    const cdpManager = await ethers.getContractAt([
        "function owns(uint256) view returns (address)"
    ], cdpManagerAddr);

    const owner = await cdpManager.owns(cdpId);
    console.log(`CDP ${cdpId} owner: ${owner}`);

    const Alice = "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384";
    console.log(`Alice Address: ${Alice}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
