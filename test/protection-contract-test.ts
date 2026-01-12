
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
    MCD_VAT,
    MCD_SPOTTER,
    PROXY_ACTIONS,
    PROXY_REGISTRY,
    WETH,
} from "./addresses";

describe("ProtectionContract + Maker Vault", function () {
    beforeEach(async () => {
        await resetFork();
    });

    it("deploys ProtectionContract, opens Maker Vault, borrows DAI, and transfers ownership", async () => {
        const [user, otherUser] = await ethers.getSigners();
        const userAddr = await user.getAddress();
        await setBalance(userAddr, "100");

        const dai = await ethers.getContractAt(IERC20_ABI, DAI, user);
        const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, user);

        // 1. Maker Vault Setup (DSProxy)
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

        const cdpBytes32 = await proxy.execute.staticCall(PROXY_ACTIONS, openCalldata, { gasLimit: 8_000_000 });
        const cdpId = BigInt(cdpBytes32);
        expect(cdpId).to.be.gt(0n);

        await (await proxy.execute(PROXY_ACTIONS, openCalldata, { gasLimit: 8_000_000 })).wait();

        // 2. Deploy ProtectionContract with cdpId
        const targetRatio = 200n; // 200%
        const ProtectionFactory = await ethers.getContractFactory("ProtectionContract");
        const protectionContract = await ProtectionFactory.deploy(
            userAddr,
            MCD_VAT,
            MCD_SPOTTER,
            CDP_MANAGER,
            MCD_JOIN_ETH_A,
            WETH, // WETH address
            cdpId,
            targetRatio
        );
        await protectionContract.waitForDeployment();

        expect(await protectionContract.vaultOwner()).to.equal(userAddr);
        expect(await protectionContract.cdpId()).to.equal(cdpId);
        expect(await protectionContract.targetCollateralRatio()).to.equal(targetRatio);

        // 3. Lock ETH and Draw DAI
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

        // 4. Transfer CDP to ProtectionContract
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

        const cdpManager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, user);
        const owner = await cdpManager.owns(cdpId);
        expect(owner).to.equal(await protectionContract.getAddress());

        // 5. GhostBuffer Deposits
        const ethDeposit = ethers.parseEther("1");
        await (await protectionContract.deposit(ethers.ZeroAddress, ethDeposit, { value: ethDeposit })).wait();
        let ethBuffer = await protectionContract.ghostBuffers(ethers.ZeroAddress);
        expect(ethBuffer.totalDeposited).to.equal(ethDeposit);
        expect(ethBuffer.totalUsed).to.equal(0n);
        expect(ethBuffer.usageCount).to.equal(0n);

        await (await dai.approve(await protectionContract.getAddress(), drawDai)).wait();
        await (await protectionContract.deposit(DAI, drawDai)).wait();
        let daiBuffer = await protectionContract.ghostBuffers(DAI);
        expect(daiBuffer.totalDeposited).to.equal(drawDai);
        expect(daiBuffer.totalUsed).to.equal(0n);
        expect(daiBuffer.usageCount).to.equal(0n);

        // 6. Price Helpers
        const currentPriceRay = await protectionContract.getCurrentPrice(ILK_ETH_A);
        const liqPriceRay = await protectionContract.getLiquidationPrice(ILK_ETH_A);

        expect(currentPriceRay).to.be.gt(0n);
        expect(liqPriceRay).to.be.gt(0n);
        expect(currentPriceRay).to.be.gt(liqPriceRay);

        // 7. Security Check: Original Creator cannot operate the vault
        const ownerAtCheck = await cdpManager.owns(cdpId);

        const drawCalldata = proxyActions.interface.encodeFunctionData("draw", [
            CDP_MANAGER,
            MCD_JUG,
            MCD_JOIN_DAI,
            cdpId,
            ethers.parseEther("100"),
        ]);

        // This should fail because the proxy no longer owns the CDP
        await expect(
            proxy.execute(PROXY_ACTIONS, drawCalldata, {
                gasLimit: 8_000_000,
            })
        ).to.be.reverted;
    });
});
