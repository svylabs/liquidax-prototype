import { ethers } from "hardhat";
import { DAI } from "../test/addresses";
import { IERC20_ABI } from "../test/abis";

async function main() {
    const target = process.env.TARGET;
    const amount = process.env.AMOUNT || "10000";

    if (!target) {
        console.error("Set TARGET environment variable");
        process.exit(1);
    }

    const [deployer] = await ethers.getSigners();
    const dai = await ethers.getContractAt(IERC20_ABI, DAI, deployer);

    // Well-known DAI whales
    const WHALES = [
        "0x60FaAe176336dAb62e284Fe19B885B09Ad79dEFE",
        "0xF977814e90dA44bFA03b6295A0616a897441aceC",
        "0x47ac0Fb4F2D84898e4D9E7b4DaB3C24507a6D503",
        "0xBE0eB53F46cd730d13361E343E08bbC007Cc14a0"
    ];

    let whaleSigner;
    for (const whale of WHALES) {
        try {
            console.log(`Trying whale ${whale}...`);
            const addr = ethers.getAddress(whale.toLowerCase());
            whaleSigner = await ethers.getImpersonatedSigner(addr);

            // Check balance
            const bal = await dai.balanceOf(addr);
            if (bal > ethers.parseEther(amount)) {
                console.log(`Found whale with sufficient balance: ${ethers.formatEther(bal)} DAI`);
                break;
            }
        } catch (e) {
            console.log(`Whale ${whale} failed or insufficient balance.`);
        }
    }

    if (!whaleSigner) {
        throw new Error("No sufficient DAI whale found.");
    }

    // Fund whale with ETH for gas
    await deployer.sendTransaction({
        to: whaleSigner.address,
        value: ethers.parseEther("1.0"),
    });

    const amountWei = ethers.parseEther(amount);

    console.log(`Transferring ${amount} DAI to ${target}...`);
    await (dai.connect(whaleSigner) as any).transfer(target, amountWei);

    console.log("Success!");
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
