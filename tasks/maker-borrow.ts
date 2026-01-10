
import { task } from "hardhat/config";
import * as dotenv from "dotenv";
import {
    IPROXY_REGISTRY_ABI,
    IDS_PROXY_ABI,
    IPROXY_ACTIONS_ABI,
    IERC20_ABI,
} from "../test/abis";
import {
    PROXY_REGISTRY,
    PROXY_ACTIONS,
    CDP_MANAGER,
    MCD_JUG,
    MCD_JOIN_ETH_A,
    MCD_JOIN_DAI,
    ILK_ETH_A,
    DAI,
} from "../test/addresses";

task("maker:borrow", "Deposits ETH and borrows DAI from MakerDAO")
    .addOptionalParam("eth", "Amount of ETH to deposit", "1.0")
    .addOptionalParam("dai", "Amount of DAI to borrow", "1000")
    .setAction(async (taskArgs, hre) => {
        const { ethers } = hre;
        dotenv.config();

        const privateKey = process.env.PRIVATE_KEY;
        if (!privateKey) {
            throw new Error("PRIVATE_KEY not found in .env");
        }

        const wallet = new ethers.Wallet(privateKey, ethers.provider);
        const userAddr = await wallet.getAddress();
        console.log(`Using wallet: ${userAddr}`);

        const { eth: ethAmount, dai: daiAmount } = taskArgs;

        // 1) Get/build DSProxy
        const registry = await ethers.getContractAt(
            IPROXY_REGISTRY_ABI,
            PROXY_REGISTRY,
            wallet
        );

        let proxyAddr = await registry.proxies(userAddr);
        if (proxyAddr === ethers.ZeroAddress) {
            console.log("No DSProxy found. Building one...");
            const tx = await registry.build();
            await tx.wait();
            proxyAddr = await registry.proxies(userAddr);
            console.log(`DSProxy built at: ${proxyAddr}`);
        } else {
            console.log(`Using existing DSProxy: ${proxyAddr}`);
        }

        const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, wallet);
        const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, wallet);

        // 2) Open Vault and Draw DAI (Atomic)
        const lockEth = ethers.parseEther(ethAmount);
        const drawDai = ethers.parseEther(daiAmount);

        console.log(`Depositing ${ethers.formatEther(lockEth)} ETH and borrowing ${ethers.formatEther(drawDai)} DAI...`);

        const openLockDrawCalldata = proxyActions.interface.encodeFunctionData(
            "openLockETHAndDraw",
            [
                CDP_MANAGER,
                MCD_JUG,
                MCD_JOIN_ETH_A,
                MCD_JOIN_DAI,
                ILK_ETH_A,
                drawDai,
            ]
        );

        const tx = await proxy.execute(PROXY_ACTIONS, openLockDrawCalldata, {
            value: lockEth,
            gasLimit: 8_000_000,
        });

        console.log(`Transaction sent: ${tx.hash}`);
        await tx.wait();
        console.log("Transaction confirmed!");

        // 3) Check DAI Balance
        const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);
        const balance = await dai.balanceOf(userAddr);
        console.log(`New DAI Balance: ${ethers.formatEther(balance)} DAI`);
    });
