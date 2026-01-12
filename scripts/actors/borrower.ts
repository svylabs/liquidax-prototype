import { ethers } from "hardhat";
import { getWallet, parseArgs, log } from "./actor-utils";
import {
    IPROXY_REGISTRY_ABI,
    IDS_PROXY_ABI,
    IPROXY_ACTIONS_ABI,
    IERC20_ABI,
} from "../../test/abis";
import {
    PROXY_REGISTRY,
    PROXY_ACTIONS,
    CDP_MANAGER,
    MCD_JUG,
    MCD_JOIN_ETH_A,
    MCD_JOIN_DAI,
    ILK_ETH_A,
    DAI,
} from "../../test/addresses";

export const actions: Record<string, (args: string[]) => Promise<void>> = {
    "open-vault": async (args: string[]) => {
        const params = parseArgs(args);
        const ethAmount = params.eth || "1.0";
        const daiAmount = params.dai || "100";

        const wallet = await getWallet();
        const userAddr = await wallet.getAddress();

        log.info(`Using wallet: ${userAddr}`);

        // 1) Get/build DSProxy
        const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, wallet);
        let proxyAddr = await registry.proxies(userAddr);
        if (proxyAddr === ethers.ZeroAddress) {
            log.info("No DSProxy found. Building one...");
            await (await registry.build()).wait();
            proxyAddr = await registry.proxies(userAddr);
            log.info(`DSProxy built at: ${proxyAddr}`);
        }

        const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, wallet);
        const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, wallet);

        // 2) Open Vault and Draw DAI
        const lockEth = ethers.parseEther(ethAmount);
        const drawDai = ethers.parseEther(daiAmount);

        log.info(`Depositing ${ethAmount} ETH and borrowing ${daiAmount} DAI...`);

        const openLockDrawCalldata = proxyActions.interface.encodeFunctionData(
            "openLockETHAndDraw",
            [CDP_MANAGER, MCD_JUG, MCD_JOIN_ETH_A, MCD_JOIN_DAI, ILK_ETH_A, drawDai]
        );

        const tx = await proxy.execute(PROXY_ACTIONS, openLockDrawCalldata, {
            value: lockEth,
            gasLimit: 8_000_000,
        });

        log.info(`Transaction sent: ${tx.hash}`);
        await tx.wait();

        const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);
        const balance = await dai.balanceOf(userAddr);
        log.success(`New DAI Balance: ${ethers.formatEther(balance)} DAI`);
    },
    "check-balance": async () => {
        const wallet = await getWallet();
        const userAddr = await wallet.getAddress();
        const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);
        const ethBal = await ethers.provider.getBalance(userAddr);
        const daiBal = await dai.balanceOf(userAddr);
        log.info(`Wallet: ${userAddr}`);
        log.info(`ETH Balance: ${ethers.formatEther(ethBal)} ETH`);
        log.info(`DAI Balance: ${ethers.formatEther(daiBal)} DAI`);
    }
};
