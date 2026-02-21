
import { task } from "hardhat/config";
import { MCD_VAT, MCD_SPOTTER, ILK_ETH_A } from "../test/addresses";
import { ISPOTTER_ABI, IVAT_ABI } from "../test/abis";

task("price:update", "Updates the Maker oracle price")
    .addOptionalParam("price", "The target price")
    .addOptionalParam("drop", "Percentage to drop")
    .addOptionalParam("increase", "Percentage to increase")
    .setAction(async (taskArgs, hre) => {
        const { ethers, network } = hre;
        const { price: targetPriceInput, drop: dropPercent, increase: increasePercent } = taskArgs;

        if (!targetPriceInput && !dropPercent && !increasePercent) {
            console.log("Error: Must provide one of --price, --drop, or --increase");
            return;
        }

        const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
        const spotter = await ethers.getContractAt(ISPOTTER_ABI, MCD_SPOTTER);

        const { art, rate, spot, line, dust } = await vat.ilks(ILK_ETH_A);
        const par = await spotter.par();
        const { pip, mat } = await spotter.ilks(ILK_ETH_A);

        const currentPrice = (Number(spot) * Number(mat)) / Number(par);
        console.log("Current Price (from Spotter):", currentPrice.toFixed(2));

        let targetPrice: number;
        if (targetPriceInput) {
            targetPrice = Number(targetPriceInput);
        } else if (dropPercent) {
            targetPrice = currentPrice * (1 - Number(dropPercent) / 100);
        } else {
            targetPrice = currentPrice * (1 + Number(increasePercent) / 100);
        }

        console.log(`Setting new target price to: ${targetPrice.toFixed(2)}`);

        const RAY = BigInt(10) ** BigInt(27);
        const PAR = BigInt(par);
        const MAT = BigInt(mat);
        const priceRay = BigInt(Math.floor(targetPrice * 1e9)) * BigInt(1e18); // 10^9 * 10^18 = 10^27

        const newSpot = (priceRay * PAR) / MAT;

        const ilkSlot = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ILK_ETH_A, 2n]);
        const spotSlot = "0x" + (BigInt(ilkSlot) + 2n).toString(16);

        await network.provider.send("hardhat_setStorageAt", [
            MCD_VAT,
            spotSlot,
            ethers.toBeHex(newSpot, 32)
        ]);

        console.log("Price updated successfully in Vat!");
    });
