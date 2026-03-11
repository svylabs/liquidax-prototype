const { ethers, network } = require("hardhat");

async function main() {
    const osmAddr = "0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763";
    const proxyToWhitelist = "0x40Cb31C04B6F0044ee6Bf7136dB643E7aBdfC647";
    const govAddr = "0xE72DCE90B3215A2ae03D72510A44988b053cDa7b";

    console.log(`Setting balance for Governance: ${govAddr}`);
    await network.provider.send("hardhat_setBalance", [
        govAddr,
        "0xde0b6b3a7640000", // 1 ETH in hex
    ]);

    console.log(`Impersonating Governance: ${govAddr}`);
    await network.provider.request({
        method: "hardhat_impersonateAccount",
        params: [govAddr],
    });

    const govSigner = await ethers.getSigner(govAddr);

    const osm = await ethers.getContractAt([
        "function kiss(address) external",
        "function rely(address) external"
    ], osmAddr, govSigner);

    console.log(`Whitelisting ${proxyToWhitelist} on OSM ${osmAddr}...`);
    try {
        const tx = await osm.kiss(proxyToWhitelist);
        await tx.wait();
        console.log("SUCCESS via kiss()");
    } catch (err) {
        console.log("kiss() failed, trying rely()...");
        try {
            const tx2 = await osm.rely(proxyToWhitelist);
            await tx2.wait();
            console.log("SUCCESS via rely()");
        } catch (err2) {
            console.log("Both kiss() and rely() failed.");
            console.log(err2.message);
        }
    }

    await network.provider.request({
        method: "hardhat_stopImpersonatingAccount",
        params: [govAddr],
    });
}

main().catch(console.error);
