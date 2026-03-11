const { ethers } = require("hardhat");

async function main() {
    const {
        MCD_JOIN_ETH_A,
        MCD_JOIN_DAI,
        CDP_MANAGER,
        PROXY_REGISTRY,
        PROXY_ACTIONS,
        MCD_VAT,
        MCD_JUG,
        MCD_SPOTTER,
        DAI,
        WETH,
        DaiPool_S2
    } = require("../test/addresses");

    const addresses = {
        MCD_JOIN_ETH_A,
        MCD_JOIN_DAI,
        CDP_MANAGER,
        PROXY_REGISTRY,
        PROXY_ACTIONS,
        MCD_VAT,
        MCD_JUG,
        MCD_SPOTTER,
        DAI,
        WETH,
        DaiPool_S2
    };

    for (const [name, addr] of Object.entries(addresses)) {
        const code = await ethers.provider.getCode(addr);
        console.log(`${name} (${addr}): ${code.length > 2 ? 'HAS CODE (' + code.length + ' bytes)' : 'EMPTY'}`);
    }
}

main().catch(console.error);
