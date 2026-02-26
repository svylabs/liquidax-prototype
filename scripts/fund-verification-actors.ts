import { ethers } from "hardhat";
import * as fs from "fs";
import { DAI, WETH } from "../test/addresses";
import { IERC20_ABI } from "../test/abis";

async function main() {
    const scenarioPath = process.env.SCENARIO_PATH || "./scenarios/gastank-v1.json";
    console.log(`Using scenario: ${scenarioPath}`);
    const scenario = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

    const [deployer] = await ethers.getSigners();
    const dai = await ethers.getContractAt(IERC20_ABI, DAI, deployer);

    // Find all actors in the scenario
    const actors = scenario.actors || [];

    for (const actor of actors) {
        console.log(`Funding ${actor.name} (${actor.address})...`);
        // 1. Fund ETH (1000 ETH)
        await ethers.provider.send('hardhat_setBalance', [actor.address, '0x21E19E0C9BAB2400000']);
    }

    // 2. Fund DAI (robust whale selection)
    const WHALES = [
        "0x47ac0Fb4F2D84898e4D9E7b4DaB3C24507a6D503",
        "0x60FaAe176336dAb62e284Fe19B885B09Ad79dEFE",
        "0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643",
        "0xF977814e90dA44bFA03b6295A0616a897441aceC",
        "0x075e1155f6730515096f5194d8d9ca5d754a0f19",
        "0x8EB8a3b98659Cce529399993f714446c50b92AA7",
        "0x4B37788D3ab256793A606A0B1cCD4d5aC9A98e83"
    ];

    let whaleSigner;
    for (const whaleAddr of WHALES) {
        try {
            const whale = whaleAddr.toLowerCase();
            await ethers.provider.send("hardhat_setBalance", [whale, "0xDE0B6B3A7640000"]); // 1 ETH for gas
            await ethers.provider.send("hardhat_impersonateAccount", [whale]);
            const signer = await ethers.getSigner(whale);
            const bal = await dai.balanceOf(whale);
            console.log(`Whale ${whale} has ${ethers.formatEther(bal)} DAI`);
            if (bal >= ethers.parseEther("200000")) {
                whaleSigner = signer;
                break;
            }
        } catch (e) {
            console.log(`Whale ${whaleAddr} failed.`);
        }
    }

    if (!whaleSigner) throw new Error("No sufficient DAI whale found.");

    for (const actor of actors) {
        console.log(`Transferring 50,000 DAI to ${actor.name}...`);
        await (dai.connect(whaleSigner) as any).transfer(actor.address, ethers.parseEther("50000"));
    }

    // 3. Fund WETH (via wrap)
    const weth = await ethers.getContractAt(["function deposit() payable", "function transfer(address,uint) returns(bool)"], WETH, deployer);
    for (const actor of actors) {
        console.log(`Wrapping 50 WETH for ${actor.name}...`);
        const actorSigner = await ethers.getImpersonatedSigner(actor.address);
        await weth.connect(actorSigner).deposit({ value: ethers.parseEther("50") });
    }

    console.log(`All actors funded in ${scenarioPath}`);
}

main().catch(e => { console.error(e); process.exit(1); });
