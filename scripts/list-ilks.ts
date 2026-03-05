import { ethers } from "hardhat";
import { MCD_VAT } from "../test/addresses";

async function main() {
    const vat = await ethers.getContractAt([
        "function ilks(bytes32) view returns (uint256, uint256, uint256, uint256, uint256)"
    ], MCD_VAT);

    const ilks = [
        "ETH-A", "BAT-A", "WBTC-A", "USDC-A", "LINK-A", "WSTETH-A", "RENBTC-A", "YFI-A", "MANA-A"
    ];

    console.log("Checking ILKs...");
    for (const name of ilks) {
        const ilk = ethers.encodeBytes32String(name);
        try {
            const data: any = await vat.ilks(ilk);
            // data[0] is 'Art' (total debt), data[1] is 'rate'
            if (data[1] > 0n) {
                console.log(`[FOUND] ${name}`);
            } else {
                console.log(`[EMPTY] ${name}`);
            }
        } catch (e) {
            console.log(`[ERROR] ${name}`);
        }
    }
}

main().catch(console.error);
