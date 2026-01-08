
import { ethers } from "hardhat";
import { MCD_VAT, ILK_ETH_A } from "../test/addresses";

async function main() {
    const vat = await ethers.getContractAt([
        "function ilks(bytes32) external view returns (uint256, uint256, uint256, uint256, uint256)"
    ], MCD_VAT);

    const [Art, rate, spot] = await vat.ilks(ILK_ETH_A);
    console.log("Current Spot:", spot.toString());

    for (let slot = 0; slot < 10; slot++) {
        const h = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ILK_ETH_A, BigInt(slot)]);
        const base = BigInt(h);

        for (let offset = 0; offset < 5; offset++) {
            const val = await ethers.provider.getStorage(MCD_VAT, "0x" + (base + BigInt(offset)).toString(16));
            if (BigInt(val) === spot) {
                console.log(`Found spot at slot ${slot}, offset ${offset}`);
                return;
            }
        }
    }
}

main();
