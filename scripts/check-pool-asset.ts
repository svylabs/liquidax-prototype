import { ethers } from "hardhat";
import { DAI, WETH } from "../test/addresses";

async function main() {
    const poolAddr = "0xC387B89cb3C4D966e19FB0AfB25630ca87f0868B";
    const pool = await ethers.getContractAt(["function asset() view returns (address)"], poolAddr);

    const asset = await pool.asset();
    console.log("Pool Asset Address:", asset);
    console.log("DAI Address:       ", DAI);
    console.log("WETH Address:      ", WETH);

    if (asset.toLowerCase() === DAI.toLowerCase()) {
        console.log("CONFIRMED: Pool is using DAI");
    } else if (asset.toLowerCase() === WETH.toLowerCase()) {
        console.log("CONFIRMED: Pool is using WETH");
    } else {
        console.log("UNKNOWN ASSET");
    }
}

main().catch(console.error);
