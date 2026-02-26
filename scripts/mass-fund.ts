import { ethers } from "hardhat";
import { DAI } from "../test/addresses";
import { IERC20_ABI } from "../test/abis";

async function main() {
    const actors = [
        { name: "UW_G", address: "0x848787860595314105BD50573FDa5795B7e27452", eth: "1000", dai: "50000" },
        { name: "Alice_G", address: "0x9Db948B6B9DDFDB4313D92DDC5157172376F8384", eth: "1000", dai: "1000" },
        { name: "Bot_G", address: "0x2Fa55c4CD4BD760f0d8155b05a86E93237D1423e", eth: "10", dai: "0" }
    ];

    const [deployer] = await ethers.getSigners();
    const dai = await ethers.getContractAt(IERC20_ABI, DAI, deployer);

    // 1. Fund ETH
    for (const actor of actors) {
        console.log(`Funding ${actor.name} (${actor.address}) with ${actor.eth} ETH...`);
        await ethers.provider.send("hardhat_setBalance", [
            actor.address,
            "0x" + (BigInt(ethers.parseEther(actor.eth))).toString(16)
        ]);
    }

    // 2. Fund DAI
    const WHALES = [
        "0x60FaAe176336dAb62e284Fe19B885B09Ad79dEFE",
        "0xF977814e90dA44bFA03b6295A0616a897441aceC",
        "0x47ac0Fb4F2D84898e4D9E7b4DaB3C24507a6D503"
    ];

    let whaleSigner;
    for (const whaleAddr of WHALES) {
        try {
            const whale = whaleAddr.toLowerCase();
            await ethers.provider.send("hardhat_setBalance", [whale, "0xDE0B6B3A7640000"]); // 1 ETH for gas
            const signer = await ethers.getImpersonatedSigner(whale);
            const bal = await dai.balanceOf(whale);
            console.log(`Whale ${whale} has ${ethers.formatEther(bal)} DAI`);
            if (bal > ethers.parseEther("60000")) {
                whaleSigner = signer;
                break;
            }
        } catch (e) {
            console.log(`Whale ${whaleAddr} failed.`);
        }
    }

    if (!whaleSigner) throw new Error("No sufficient DAI whale found.");

    for (const actor of actors) {
        if (BigInt(actor.dai) > 0n) {
            console.log(`Funding ${actor.name} with ${actor.dai} DAI...`);
            await (dai.connect(whaleSigner) as any).transfer(actor.address, ethers.parseEther(actor.dai));
        }
    }

    console.log("Mass funding complete!");
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
