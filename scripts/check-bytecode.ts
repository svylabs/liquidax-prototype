import { ethers } from "hardhat";
import { MCD_VAT, MCD_JOIN_ETH_A, MCD_JOIN_DAI } from "../test/addresses";

async function main() {
    const addrs = [
        { name: "MCD_VAT", addr: MCD_VAT },
        { name: "MCD_JOIN_ETH_A", addr: MCD_JOIN_ETH_A },
        { name: "MCD_JOIN_DAI", addr: MCD_JOIN_DAI },
        { name: "BAT-Join", addr: "0x3d0b191282fc4d359740275062f3665a72064e94" },
        { name: "WBTC-Join", addr: "0xbfec4ef129baf2a4ae1d8474a544caaf67806548" },
        { name: "WSTETH-Join", addr: "0x0b92293cd4abf2d7e5c988d9b585cdeaf45ef31a" }
    ];

    for (const item of addrs) {
        const code = await ethers.provider.getCode(item.addr);
        console.log(`${item.name} (${item.addr}): ${code.length > 2 ? "CONTRACT" : "EMPTY"}`);
    }
}

main().catch(console.error);
