const { ethers, network } = require("hardhat");

async function main() {
    const { MCD_SPOTTER, ILK_ETH_A, PROXY_REGISTRY } = require("../test/addresses");
    const { IPROXY_REGISTRY_ABI } = require("../test/abis");

    const scenarioPath = process.env.SCENARIO;
    if (!scenarioPath) {
        console.log("SCENARIO env var required");
        process.exit(1);
    }
    const scenario = require("../" + scenarioPath);

    const [deployer] = await ethers.getSigners();

    // 1. Find the OSM address from Spotter
    const spotter = await ethers.getContractAt([
        "function ilks(bytes32) view returns (address,uint256)",
        "function poke(bytes32) external"
    ], MCD_SPOTTER, deployer);
    const [osmAddr, mat] = await spotter.ilks(ILK_ETH_A);
    console.log(`OSM Addr: ${osmAddr}`);

    // 2. Make deployer a ward on OSM to allow whitelisting
    const slot = ethers.keccak256(
        ethers.concat([
            ethers.zeroPadValue(deployer.address, 32),
            ethers.zeroPadValue("0x00", 32)
        ])
    );
    await network.provider.send("hardhat_setStorageAt", [
        osmAddr,
        slot,
        ethers.zeroPadValue("0x01", 32)
    ]);
    console.log("Deployer made ward on OSM.");

    const osm = await ethers.getContractAt([
        "function kiss(address) external"
    ], osmAddr, deployer);

    // 3. Whitelist actors and their proxies
    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, deployer);

    for (const actor of scenario.actors) {
        console.log(`Whitelisting ${actor.name} (${actor.address})...`);
        await (await osm.kiss(actor.address)).wait();

        const proxyAddr = await registry.proxies(actor.address);
        if (proxyAddr !== ethers.ZeroAddress) {
            console.log(`Whitelisting proxy ${proxyAddr} for ${actor.name}...`);
            await (await osm.kiss(proxyAddr)).wait();
        }
    }

    // Also whitelist deployer for poking
    await (await osm.kiss(deployer.address)).wait();

    // 4. Update Price in Vat
    console.log("Poking spotter...");
    await (await spotter.poke(ILK_ETH_A)).wait();
    console.log("Maker setup complete.");
}

main().catch(console.error);
