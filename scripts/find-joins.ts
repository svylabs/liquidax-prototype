import { ethers } from "hardhat";

async function main() {
    const potentialJoins = [
        "0x3d0b191282fc4d359740275062f3665a72064e94", // BAT-A
        "0xbfec4ef129baf2a4ae1d8474a544caaf67806548", // WBTC-A
        "0xa1910521a3b3459c339503f060322c35a1fd1331", // USDC-A
        "0xdfe61ca209426f00db1598f451f2A747e4590941", // LINK-A
    ];

    for (const addr of potentialJoins) {
        console.log(`Checking ${addr}...`);
        const join = await ethers.getContractAt([
            "function gem() external view returns (address)",
            "function ilk() external view returns (bytes32)"
        ], addr);
        try {
            const gem = await join.gem();
            const ilk = await join.ilk();
            console.log(`Join: ${addr}, Gem: ${gem}, Ilk: ${ilk}`);
        } catch (e) {
            console.log(`Join: ${addr}, Not found or not a gem join`);
        }
    }
}

main().catch(console.error);
