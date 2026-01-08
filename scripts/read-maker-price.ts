
import { ethers } from "hardhat";
import { MCD_VAT, ILK_ETH_A } from "../test/addresses";

const SPOTTER_ADDR = "0x65C79fcB50Ca1594B025960e539eD7A9a6D434A3";
const SPOTTER_ABI = [
    "function ilks(bytes32) view returns (address pip, uint256 mat)",
    "function par() view returns (uint256)",
];
const VAT_ABI = [
    "function ilks(bytes32) view returns (uint256 Art, uint256 rate, uint256 spot, uint256 line, uint256 dust)",
];

async function main() {
    const spotter = await ethers.getContractAt(SPOTTER_ABI, SPOTTER_ADDR);
    const vat = await ethers.getContractAt(VAT_ABI, MCD_VAT);

    const { mat } = await spotter.ilks(ILK_ETH_A);
    const { spot } = await vat.ilks(ILK_ETH_A);
    const par = await spotter.par();

    console.log("Mat (liquidation ratio):", mat.toString());
    console.log("Spot (price/mat):", spot.toString());
    console.log("Par (DAI adjustment):", par.toString());

    // In MakerDAO: spot = (price / (par * mat))
    // Wait, actually spot = (val * par) / mat 
    // where val is the price in ray.
    // So price = (spot * mat) / par

    const RAY = 10n ** 27n;
    const priceRay = (spot * mat) / par;

    console.log("Calculated ETH Price (ray):", priceRay.toString());
    console.log("Calculated ETH Price (USD):", ethers.formatUnits(priceRay, 27));
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
