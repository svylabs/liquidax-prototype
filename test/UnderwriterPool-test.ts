import { expect } from "chai";
import { ethers, network } from "hardhat";
import { GhostBuffer, UnderwriterPool } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("UnderwriterPool", function () {
    let pool: UnderwriterPool;
    let manager: SignerWithAddress;
    let user1: SignerWithAddress;
    let user2: SignerWithAddress;
    let borrower: SignerWithAddress;
    let ghostBuffer: GhostBuffer;

    const fillDuration = 3600;
    const minimumBuffer = ethers.parseEther("10");
    const initialPremium = ethers.parseEther("1");

    beforeEach(async function () {
        [manager, user1, user2, borrower] = await (ethers as any).getSigners();

        const PoolFactory = await ethers.getContractFactory("UnderwriterPool");
        pool = await PoolFactory.deploy(manager.address) as UnderwriterPool;

        const GhostBufferFactory = await ethers.getContractFactory("GhostBuffer");
        ghostBuffer = await GhostBufferFactory.deploy(
            borrower.address,
            fillDuration,
            minimumBuffer,
            { value: initialPremium }
        ) as GhostBuffer;
    });

    describe("Staking", function () {
        it("Should award shares correctly on deposit", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("5") });
            expect(await pool.shares(user1.address)).to.equal(ethers.parseEther("5"));
            expect(await pool.totalShares()).to.equal(ethers.parseEther("5"));
            expect(await pool.totalAssets()).to.equal(ethers.parseEther("5"));
        });

        it("Should calculate shares correctly after premium is added", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("10") });

            // Simulate pool receiving premium directly (e.g. from a buffer)
            await manager.sendTransaction({
                to: await pool.getAddress(),
                value: ethers.parseEther("2")
            });

            // Price per share is now 1.2
            // User 2 deposits 6 ETH, should get 5 shares (6 / 1.2)
            await pool.connect(user2).deposit({ value: ethers.parseEther("6") });
            expect(await pool.shares(user2.address)).to.equal(ethers.parseEther("5"));
        });
    });

    describe("Deployment and Manager Actions", function () {
        it("Should allow manager to deploy to a buffer", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("15") });

            const deployAmount = ethers.parseEther("10");
            await pool.connect(manager).deploy(await ghostBuffer.getAddress(), deployAmount);

            expect(await pool.deployedFunds()).to.equal(deployAmount);
            expect(await ghostBuffer.totalCollateral()).to.equal(deployAmount);
            expect(await ghostBuffer.isActivated()).to.be.true;
        });

        it("Should fail if non-manager tries to deploy", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("10") });
            await expect(
                pool.connect(user1).deploy(await ghostBuffer.getAddress(), ethers.parseEther("5"))
            ).to.be.revertedWith("Only manager");
        });
    });

    describe("Withdrawals and Liquidity", function () {
        it("Should allow withdrawal of liquid funds", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("10") });

            const initialBalance = await ethers.provider.getBalance(user1.address);
            const tx = await pool.connect(user1).withdraw(ethers.parseEther("5"));
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(user1.address);
            expect(finalBalance).to.equal(initialBalance + ethers.parseEther("5") - gasUsed);
        });

        it("Should fail withdrawal if pool is illiquid", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("10") });

            // Manager deploys 8 ETH
            await pool.connect(manager).deploy(await ghostBuffer.getAddress(), ethers.parseEther("8"));

            // User tries to withdraw 5 ETH (worth 5 ETH but pool only has 2 ETH liquid)
            await expect(pool.connect(user1).withdraw(ethers.parseEther("5")))
                .to.be.revertedWith("Insufficient liquidity");
        });

        it("Should allow withdrawal after reclaiming funds from failed buffer", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("10") });

            // Deploys 8 ETH to a buffer that won't activate (min buffer 10)
            await pool.connect(manager).deploy(await ghostBuffer.getAddress(), ethers.parseEther("8"));

            // Move time past deadline
            await network.provider.send("evm_increaseTime", [fillDuration + 1]);
            await network.provider.send("evm_mine");

            // Reclaim
            await pool.connect(manager).reclaim(await ghostBuffer.getAddress());
            expect(await pool.deployedFunds()).to.equal(0);

            // Now withdrawal should succeed
            await expect(pool.connect(user1).withdraw(ethers.parseEther("10"))).to.not.be.reverted;
        });
    });

    describe("Premium Distribution", function () {
        it("Should increase share value when premium is claimed", async function () {
            await pool.connect(user1).deposit({ value: ethers.parseEther("10") });

            // Deploy full required amount to activate
            await pool.connect(manager).deploy(await ghostBuffer.getAddress(), ethers.parseEther("10"));

            // Claim premium (1 ETH)
            await pool.connect(manager).claimPremium(await ghostBuffer.getAddress());

            // Total assets should now be 11 ETH (10 deployed + 1 premium)
            expect(await pool.totalAssets()).to.equal(ethers.parseEther("11"));

            // User 1's 10 shares are now worth 11 ETH
            // But they are still illiquid because 10 ETH is still "deployed"
            await expect(pool.connect(user1).withdraw(ethers.parseEther("10")))
                .to.be.revertedWith("Insufficient liquidity");

            // If someone else deposits 10 ETH more, user 1 can withdraw their 11 ETH
            await pool.connect(user2).deposit({ value: ethers.parseEther("10") });
            await expect(pool.connect(user1).withdraw(ethers.parseEther("10"))).to.not.be.reverted;
        });
    });

    describe("Instant Liquidity", function () {
        const baseRate = ethers.parseEther("0.1");
        const durationRate = ethers.parseEther("0.1"); // per day
        const collateralRate = 100; // 1% (basis points)

        beforeEach(async function () {
            await pool.connect(manager).setPricingParams(baseRate, durationRate, collateralRate);
            await pool.connect(user1).deposit({ value: ethers.parseEther("20") });
        });

        it("Should calculate price correctly", async function () {
            const amount = ethers.parseEther("10");
            const duration = 86400; // 1 day

            // Expected = 0.1 (base) + (0.1 * 1 / 1) (duration) + (10 * 100 / 10000) (collateral)
            // = 0.1 + 0.1 + 0.1 = 0.3 ETH
            const price = await pool.getPrice(amount, duration);
            expect(price).to.equal(ethers.parseEther("0.3"));
        });

        it("Should allow borrower to buy instant protection", async function () {
            const amount = ethers.parseEther("10");
            const duration = 86400;
            const price = await pool.getPrice(amount, duration);

            const tx = await pool.connect(borrower).buyProtection(amount, duration, { value: price });
            const receipt = await tx.wait();

            // Find Deployed event
            const event = receipt!.logs.find((log: any) => {
                try {
                    return pool.interface.parseLog(log)?.name === 'Deployed';
                } catch (e) {
                    return false;
                }
            });
            const bufferAddr = pool.interface.parseLog(event as any)!.args[0];

            const ghostBufferContract = await ethers.getContractAt("GhostBuffer", bufferAddr);
            expect(await ghostBufferContract.isActivated()).to.be.true;
            expect(await ghostBufferContract.totalCollateral()).to.equal(amount);
            expect(await pool.deployedFunds()).to.equal(amount);
            expect(await pool.totalAssets()).to.equal(ethers.parseEther("20.3")); // 20 (user1) + 0.3 (premium)
        });

        it("Should refund excess payment", async function () {
            const amount = ethers.parseEther("10");
            const duration = 86400;
            const price = await pool.getPrice(amount, duration);

            const initialBalance = await ethers.provider.getBalance(borrower.address);
            const tx = await pool.connect(borrower).buyProtection(amount, duration, { value: price + ethers.parseEther("1") });
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(borrower.address);
            // Should only be down 'price' + 'gasUsed'
            expect(finalBalance).to.equal(initialBalance - price - gasUsed);
        });

        it("Should fail if insufficient premium is sent", async function () {
            const amount = ethers.parseEther("10");
            const duration = 86400;
            const price = await pool.getPrice(amount, duration);

            await expect(pool.connect(borrower).buyProtection(amount, duration, { value: price - 1n }))
                .to.be.revertedWith("Insufficient premium");
        });

        it("Should fail if pool lacks liquidity", async function () {
            const amount = ethers.parseEther("25"); // Pool only has 20
            const duration = 86400;
            const price = await pool.getPrice(amount, duration);

            await expect(pool.connect(borrower).buyProtection(amount, duration, { value: price }))
                .to.be.revertedWith("Insufficient pool liquidity");
        });
    });
});
