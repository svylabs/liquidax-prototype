import { ethers, network } from "hardhat";
import { parseArgs, log } from "./actor-utils";
import { MCD_VAT, MCD_SPOTTER, ILK_ETH_A } from "../../test/addresses";
import { ISPOTTER_ABI, IVAT_ABI } from "../../test/abis";

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "update-price": async (args: string[]) => {
        const params = parseArgs(args);
        const targetPriceInput = params.price;
        const dropPercent = params.drop;
        const increasePercent = params.increase;

        if (!targetPriceInput && !dropPercent && !increasePercent) {
            throw new Error("Must provide one of --price, --drop, or --increase");
        }

        const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
        const spotter = await ethers.getContractAt(ISPOTTER_ABI, MCD_SPOTTER);

        const { spot } = await vat.ilks(ILK_ETH_A);
        const par = await spotter.par();
        const { mat } = await spotter.ilks(ILK_ETH_A);

        const currentPrice = (Number(spot) * Number(mat)) / Number(par);
        log.info(`Current Oracle Price: ${currentPrice.toFixed(2)}`);

        let targetPrice: number;
        if (targetPriceInput) {
            targetPrice = Number(targetPriceInput);
        } else if (dropPercent) {
            targetPrice = currentPrice * (1 - Number(dropPercent) / 100);
        } else {
            targetPrice = currentPrice * (1 + Number(increasePercent) / 100);
        }

        log.info(`Updating price to: ${targetPrice.toFixed(2)} (${dropPercent ? '-' + dropPercent + '%' : increasePercent ? '+' + increasePercent + '%' : 'Manual'})`);

        const newSpot = (BigInt(Math.floor(targetPrice * 1e18)) * par) / mat / BigInt(1e18);

        const ilkSlot = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ILK_ETH_A, 2n]);
        const spotSlot = "0x" + (BigInt(ilkSlot) + 2n).toString(16);

        await network.provider.send("hardhat_setStorageAt", [
            MCD_VAT,
            spotSlot,
            ethers.toBeHex(newSpot, 32)
        ]);

        log.success("Oracle price updated successfully!");

        return {
            oldPrice: currentPrice.toFixed(2),
            newPrice: targetPrice.toFixed(2),
            change: dropPercent ? `-${dropPercent}%` : increasePercent ? `+${increasePercent}%` : "Manual"
        };
    }
};
