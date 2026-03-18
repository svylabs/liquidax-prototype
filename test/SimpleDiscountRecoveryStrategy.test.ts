import { ethers } from "hardhat";
import { expect } from "chai";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("SimpleDiscountRecoveryStrategy Unit Tests", function () {
    let strategy: any;
    let mockMPC: any;
    let mockPool: any;
    let deployer: any;
    let bot: any;
    let underwriter: any;
    let asset: any;

    const COLLATERAL_PRICE = ethers.parseUnits("1500", 27); // 1500 DAI per ETH in Ray

    beforeEach(async function () {
        [deployer, bot, underwriter] = await ethers.getSigners();

        const Strategy = await ethers.getContractFactory("SimpleDiscountRecoveryStrategy");
        strategy = await Strategy.deploy();

        // We'll use a real ERC20 for the asset to avoid complex mocking if possible
        const MockERC20 = await ethers.getContractFactory("ERC20Mock"); // Assuming a mock exists or we'll use a simple one
        asset = await MockERC20.deploy("DAI", "DAI", deployer.address, ethers.parseEther("1000000"));

        // Mock MakerProtectionContract (MPC)
        // Since we need it to return totalUsed, mechanism, etc.
        const MockMPC = await ethers.getContractFactory("MockMakerProtectionContract");
        mockMPC = await MockMPC.deploy();

        // Mock UnderwriterPool
        const MockPool = await ethers.getContractFactory("MockUnderwriterPool");
        mockPool = await MockPool.deploy();

        await mockMPC.setUnderwriterPool(await mockPool.getAddress());
        await mockMPC.setAsset(await asset.getAddress());
    });

    describe("recover", function () {
        it("should take correct collateral amount for CollateralInjection (1% discount)", async function () {
            const deficit = ethers.parseEther("1.0"); // 1 WETH deficit
            const available = ethers.parseEther("2.0");

            await mockMPC.setTotalUsed(deficit);
            await mockMPC.setMechanism(0); // CollateralInjection

            // Expected: (deficit * 100) / 99 = 1.010101...
            const expectedNeeded = (deficit * 100n) / 99n;

            await strategy.recover(await mockMPC.getAddress(), available, 0, COLLATERAL_PRICE, "0x");

            expect(await mockMPC.lastReclaimedCollateral()).to.equal(expectedNeeded);
            expect(await mockMPC.lastReclaimTo()).to.equal(await mockMPC.getAddress());
        });

        it("should cap collateral at available amount", async function () {
            const deficit = ethers.parseEther("1.0");
            const available = ethers.parseEther("0.5");

            await mockMPC.setTotalUsed(deficit);
            await mockMPC.setMechanism(0);

            await strategy.recover(await mockMPC.getAddress(), available, 0, COLLATERAL_PRICE, "0x");

            expect(await mockMPC.lastReclaimedCollateral()).to.equal(available);
        });

        it("should take correct collateral amount for RepayDebt (1% discount via price)", async function () {
            const deficit = ethers.parseEther("1500"); // 1500 DAI deficit
            const available = ethers.parseEther("2.0"); // 2 ETH available

            await mockMPC.setTotalUsed(deficit);
            await mockMPC.setMechanism(1); // RepayDebt

            // ExpectedNeeded = (deficit * 1e27 * 100) / (price * 99)
            // = (1500e18 * 1e27 * 100) / (1500e27 * 99) = 1e18 * 100 / 99 = 1.0101...
            const expectedNeeded = (deficit * BigInt(1e27) * 100n) / (COLLATERAL_PRICE * 99n);

            await strategy.recover(await mockMPC.getAddress(), available, 0, COLLATERAL_PRICE, "0x");

            const delta = 1000n; // Allow some precision jitter for Ray math
            expect(await mockMPC.lastReclaimedCollateral()).to.be.closeTo(expectedNeeded, delta);
        });

        it("should reclaim debt if collateral is insufficient (RepayDebt mode)", async function () {
            const deficit = ethers.parseEther("3000"); // 3000 DAI deficit
            const available = ethers.parseEther("1.0"); // 1 ETH available (worth 1500 DAI)

            await mockMPC.setTotalUsed(deficit);
            await mockMPC.setMechanism(1);

            await strategy.recover(await mockMPC.getAddress(), available, 10000n * BigInt(1e18), COLLATERAL_PRICE, "0x");

            // Should take all 1 ETH collateral
            expect(await mockMPC.lastReclaimedCollateral()).to.equal(available);

            // Recovered from collateral = 1 ETH * 1500 = 1500 DAI
            // Remaining deficit = 3000 - 1500 = 1500 DAI
            expect(await mockMPC.lastReclaimedDebt()).to.equal(ethers.parseEther("1500"));
        });
    });

    describe("distributeRecoveredAmounts", function () {
        it("should approve pool and call distributeRecovery", async function () {
            const debt = ethers.parseEther("100");
            const col = ethers.parseEther("1");
            const colToken = await asset.getAddress();

            await strategy.distributeRecoveredAmounts(
                await mockMPC.getAddress(),
                bot.address,
                debt,
                await asset.getAddress(),
                col,
                colToken
            );

            expect(await mockMPC.lastApprovedToken()).to.equal(colToken);
            expect(await mockMPC.lastApprovedAmount()).to.equal(col);

            // Verify call to pool
            const lastPoolArgs = await mockPool.lastRecovery();
            expect(lastPoolArgs.buffer).to.equal(await mockMPC.getAddress());
            expect(lastPoolArgs.bot).to.equal(bot.address);
            expect(lastPoolArgs.amount).to.equal(debt);
            expect(lastPoolArgs.collateralAmount).to.equal(col);
        });
    });
});
