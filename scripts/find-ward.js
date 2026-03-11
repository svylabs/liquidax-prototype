const { ethers } = require("hardhat");

async function main() {
    const { MCD_VAT, MCD_JUG, MCD_SPOTTER } = require("../test/addresses");
    const osmAddr = "0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763";
    const signers = await ethers.getSigners();
    const addressesToCheck = signers.map(s => s.address).slice(0, 20);
    addressesToCheck.push("0xE72DCE90B3215A2ae03D72510A44988b053cDa7b");
    addressesToCheck.push("0x0F560bc9c8e670EEbb83A59b97a138aF4f18e632");

    const targets = {
        VAT: MCD_VAT,
        JUG: MCD_JUG,
        SPOT: MCD_SPOTTER,
        OSM: osmAddr
    };

    for (const [name, target] of Object.entries(targets)) {
        console.log(`\nChecking ${name} at ${target}:`);
        const contract = await ethers.getContractAt([
            "function wards(address) view returns (uint256)"
        ], target);

        for (const addr of addressesToCheck) {
            try {
                const isWard = await contract.wards(addr);
                console.log(`  ${addr}: ${isWard > 0 ? 'WARD' : 'not ward'}`);
            } catch (e) {
                console.log(`  ${addr}: error (likely no wards mapping)`);
            }
        }
    }
}

main().catch(console.error);
