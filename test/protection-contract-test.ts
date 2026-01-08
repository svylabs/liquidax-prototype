
import { expect } from "chai";
import { ethers } from "hardhat";
import { resetFork, setBalance } from "./helpers";
import {
    IERC20_ABI,
    IPROXY_ACTIONS_ABI,
    IPROXY_REGISTRY_ABI,
    IDS_PROXY_ABI,
    ICDP_MANAGER_ABI,
} from "./abis";
import {
    CDP_MANAGER,
    DAI,
    ILK_ETH_A,
    MCD_JOIN_DAI,
    MCD_JOIN_ETH_A,
    MCD_JUG,
    PROXY_ACTIONS,
    PROXY_REGISTRY,
} from "./addresses";

describe("ProtectionContract + Maker Vault", function () {
    beforeEach(async () => {
        await resetFork();
    });

    it("deploys ProtectionContract, opens Maker Vault, borrows DAI, and transfers ownership", async () => {
        const [user, otherUser] = await ethers.getSigners();
        const userAddr = await user.getAddress();
        await setBalance(userAddr, "100"); // Enough ETH for gas + collateral

        // 1. Deploy ProtectionContract
        const ProtectionFactory = await ethers.getContractFactory("ProtectionContract");
        const protectionContract = await ProtectionFactory.deploy(userAddr);
        await protectionContract.waitForDeployment(); // ethers v6

        expect(await protectionContract.owner()).to.equal(userAddr);

        // 2. Maker Vault Logic
        const dai = await ethers.getContractAt(IERC20_ABI, DAI, user);
        const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, user);

        let proxyAddr = await registry.proxies(userAddr);
        if (proxyAddr === ethers.ZeroAddress) {
            await (await registry.build()).wait();
            proxyAddr = await registry.proxies(userAddr);
        }

        const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, user);
        const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, user);

        const openCalldata = proxyActions.interface.encodeFunctionData("open", [
            CDP_MANAGER,
            ILK_ETH_A,
            proxyAddr,
        ]);

        // Read return value using staticCall
        const cdpBytes32 = await proxy.execute.staticCall(PROXY_ACTIONS, openCalldata, { gasLimit: 8_000_000 });
        const cdpId = BigInt(cdpBytes32);
        expect(cdpId).to.be.gt(0n);

        // Execute open
        await (await proxy.execute(PROXY_ACTIONS, openCalldata, { gasLimit: 8_000_000 })).wait();

        // Lock ETH and Draw DAI (using fixed values: 10 ETH, 10000 DAI)
        const drawDai = ethers.parseEther("10000");
        const lockEth = ethers.parseEther("10");

        const lockDrawCalldata = proxyActions.interface.encodeFunctionData("lockETHAndDraw", [
            CDP_MANAGER,
            MCD_JUG,
            MCD_JOIN_ETH_A,
            MCD_JOIN_DAI,
            cdpId,
            drawDai,
        ]);

        await (
            await proxy.execute(PROXY_ACTIONS, lockDrawCalldata, {
                value: lockEth,
                gasLimit: 8_000_000,
            })
        ).wait();

        const daiBal = await dai.balanceOf(userAddr);
        expect(daiBal).to.be.gte(drawDai);

        // 3. Transfer CDP to ProtectionContract
        // The "give" function in ProxyActions calls manager.give(cdp, dst)
        const giveCalldata = proxyActions.interface.encodeFunctionData("give", [
            CDP_MANAGER,
            cdpId,
            await protectionContract.getAddress(),
        ]);

        await (
            await proxy.execute(PROXY_ACTIONS, giveCalldata, {
                gasLimit: 500_000,
            })
        ).wait();

        // Verify ownership
        const cdpManager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, user);
        const owner = await cdpManager.owns(cdpId);
        expect(owner).to.equal(await protectionContract.getAddress());
    });
});
