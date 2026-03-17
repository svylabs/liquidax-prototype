import { ethers } from "hardhat";
import { MCD_VAT, MCD_SPOTTER, CDP_MANAGER, MCD_JOIN_DAI, MCD_JOIN_ETH_A, WETH } from "../test/addresses";

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying as", deployer.address);

    const ProtectionFactory = await ethers.getContractFactory("MakerProtectionContract");

    try {
        const protection = await ProtectionFactory.deploy(
            deployer.address,    // _borrower
            3600,                // _fillDuration
            3600,                // _protectionDuration
            ethers.parseEther("1"), // _minimumBuffer
            WETH,                // _asset
            0,                   // FundingModel (Buffer)
            0,                   // Mechanism (CollateralInjection)
            0,                   // Strategy (OneShot)
            MCD_VAT,
            MCD_SPOTTER,
            CDP_MANAGER,
            MCD_JOIN_DAI,
            MCD_JOIN_ETH_A,
            32011,               // cdpId
            ethers.parseEther("1.1"), // triggerHF
            ethers.parseEther("1.2"), // targetHF
            deployer.address      // _protocolTreasury
        );
        console.log("Waiting for deployment...");
        await protection.waitForDeployment();
        console.log("Deployed at:", await protection.getAddress());
        console.log("Asset:", await protection.asset());
    } catch (e: any) {
        console.log("DEPLOYMENT FAILED!");
        console.log(e.message);
        if (e.data) console.log("Data:", e.data);
    }
}

main().catch(console.error);
