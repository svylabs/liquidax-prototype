// import { ethers, network } from "hardhat";
import { parseArgs, log } from "./actor-utils";
import { MCD_VAT, MCD_SPOTTER, ILK_ETH_A } from "../../test/addresses";
import { ISPOTTER_ABI, IVAT_ABI } from "../../test/abis";

interface UpdatePriceArgs {
    price?: string;
    drop?: string;
    increase?: string;
}

export async function updatePrice(params: UpdatePriceArgs) {
    const { ethers, network } = require("hardhat");
    const { price: targetPriceInput, drop: dropPercent, increase: increasePercent } = params;

    if (!targetPriceInput && !dropPercent && !increasePercent) {
        throw new Error("Must provide one of price, drop, or increase");
    }

    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
    const spotter = await ethers.getContractAt(ISPOTTER_ABI, MCD_SPOTTER);

    const { spot } = await vat.ilks(ILK_ETH_A);
    const par = await spotter.par();
    const { mat } = await spotter.ilks(ILK_ETH_A);

    const price = (BigInt(spot) * BigInt(mat)) / BigInt(par);
    log.info(`Current Oracle Price: $${ethers.formatUnits(price, 27)}`);

    const currentPriceNum = Number(ethers.formatUnits(price, 27));
    let targetPrice: number;
    if (targetPriceInput) {
        targetPrice = Number(targetPriceInput);
    } else if (dropPercent) {
        targetPrice = currentPriceNum * (1 - Number(dropPercent) / 100);
    } else {
        targetPrice = currentPriceNum * (1 + Number(increasePercent) / 100);
    }

    log.info(`Updating price to: ${targetPrice.toFixed(2)} (${dropPercent ? '-' + dropPercent + '%' : increasePercent ? '+' + increasePercent + '%' : 'Manual'})`);

    const targetPriceRay = ethers.parseUnits(targetPrice.toFixed(18), 27);
    const newSpot = (targetPriceRay * BigInt(par)) / BigInt(mat);

    const ilkSlot = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ILK_ETH_A, 2n]);
    const spotSlot = "0x" + (BigInt(ilkSlot) + 2n).toString(16);

    await network.provider.send("hardhat_setStorageAt", [
        MCD_VAT,
        spotSlot,
        ethers.toBeHex(newSpot, 32)
    ]);

    log.success("Oracle price updated successfully!");

    return {
        oldPrice: ethers.formatUnits(price, 27),
        newPrice: targetPrice.toFixed(2),
        change: dropPercent ? `-${dropPercent}%` : increasePercent ? `+${increasePercent}%` : "Manual"
    };
}

export async function fastForward(params: { seconds: string }) {
    const { network } = require("hardhat");
    const seconds = Number(params.seconds);
    await network.provider.send("evm_increaseTime", [seconds]);
    await network.provider.send("evm_mine");
    log.info(`Fast-forwarded time by ${seconds} seconds`);
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "update-price": async (args: string[]) => {
        const params = parseArgs(args);
        return updatePrice({
            price: params.price,
            drop: params.drop,
            increase: params.increase
        });
    },
    "forward": async (args: string[]) => {
        const params = parseArgs(args);
        return fastForward({ seconds: params.seconds });
    }
};
