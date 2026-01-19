import { expect } from "chai";
import { ethers, network } from "hardhat";
import { GhostBuffer } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("GhostBuffer", function () {
    let ghostBuffer: GhostBuffer;
    let borrower: SignerWithAddress;
    let underwriter1: SignerWithAddress;
    let underwriter2: SignerWithAddress;
    let otherAccount: SignerWithAddress;

    const fillDuration = 3600; // 1 hour
    const minimumBuffer = ethers.parseEther("10"); // 10 ETH
    const initialPremium = ethers.parseEther("1"); // 1 ETH

    beforeEach(async function () {
        [borrower, underwriter1, underwriter2, otherAccount] = await (ethers as any).getSigners();

        const GhostBufferFactory = await ethers.getContractFactory("GhostBuffer");
        ghostBuffer = await GhostBufferFactory.deploy(
            borrower.address,
            fillDuration,
            minimumBuffer,
            { value: initialPremium }
        ) as GhostBuffer;
    });

    describe("Deployment", function () {
        it("Should set the right borrower", async function () {
            expect(await ghostBuffer.borrower()).to.equal(borrower.address);
        });

        it("Should set the initial premium", async function () {
            expect(await ghostBuffer.totalPremium()).to.equal(initialPremium);
        });

        it("Should set the activation deadline", async function () {
            const block = await ethers.provider.getBlock("latest");
            expect(await ghostBuffer.activationDeadline()).to.be.closeTo(
                BigInt(block!.timestamp + fillDuration),
                10
            );
        });
    });

    describe("Deposits and Activation", function () {
        it("Should allow underwriters to deposit", async function () {
            const amount = ethers.parseEther("5");
            await ghostBuffer.connect(underwriter1).deposit({ value: amount });
            expect(await ghostBuffer.underwriterCollateral(underwriter1.address)).to.equal(amount);
            expect(await ghostBuffer.totalCollateral()).to.equal(amount);
        });

        it("Should automatically activate when minimum buffer is reached", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("6") });
            expect(await ghostBuffer.isActivated()).to.be.false;

            await expect(ghostBuffer.connect(underwriter2).deposit({ value: ethers.parseEther("4") }))
                .to.emit(ghostBuffer, "Activated")
                .withArgs(ethers.parseEther("10"));

            expect(await ghostBuffer.isActivated()).to.be.true;
        });

        it("Should not allow deposits after activation", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("10") });
            await expect(ghostBuffer.connect(underwriter2).deposit({ value: ethers.parseEther("1") }))
                .to.be.revertedWith("Already activated");
        });
    });

    describe("Fill or Kill", function () {
        it("Should allow withdrawal if activation failed after deadline", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("5") });

            // Move time forward
            await network.provider.send("evm_increaseTime", [fillDuration + 1]);
            await network.provider.send("evm_mine");

            const initialBalance = await ethers.provider.getBalance(underwriter1.address);
            const tx = await ghostBuffer.connect(underwriter1).withdraw();
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(underwriter1.address);
            expect(finalBalance).to.equal(initialBalance + ethers.parseEther("5") - gasUsed);
        });

        it("Should not allow withdrawal before deadline", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("5") });
            await expect(ghostBuffer.connect(underwriter1).withdraw()).to.be.revertedWith(
                "Funding period not yet over"
            );
        });

        it("Should allow borrower to withdraw premium if activation fails", async function () {
            await network.provider.send("evm_increaseTime", [fillDuration + 1]);
            await network.provider.send("evm_mine");

            const initialBalance = await ethers.provider.getBalance(borrower.address);
            const tx = await ghostBuffer.connect(borrower).withdrawPremium();
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(borrower.address);
            expect(finalBalance).to.equal(initialBalance + initialPremium - gasUsed);
        });
    });

    describe("Premium Distribution", function () {
        it("Should allow claiming premium after activation", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("6") });
            await ghostBuffer.connect(underwriter2).deposit({ value: ethers.parseEther("4") });

            expect(await ghostBuffer.isActivated()).to.be.true;

            // Underwriter 1 should get 60% of premium (0.6 ETH)
            const initialBalance1 = await ethers.provider.getBalance(underwriter1.address);
            const tx1 = await ghostBuffer.connect(underwriter1).claimPremium();
            const receipt1 = await tx1.wait();
            const gasUsed1 = receipt1!.gasUsed * receipt1!.gasPrice;

            const expectedPremium1 = (initialPremium * BigInt(6)) / BigInt(10);
            const finalBalance1 = await ethers.provider.getBalance(underwriter1.address);
            expect(finalBalance1.toString()).to.equal((initialBalance1 + expectedPremium1 - gasUsed1).toString());

            // Underwriter 2 should get 40% of premium (0.4 ETH)
            const initialBalance2 = await ethers.provider.getBalance(underwriter2.address);
            const tx2 = await ghostBuffer.connect(underwriter2).claimPremium();
            const receipt2 = await tx2.wait();
            const gasUsed2 = receipt2!.gasUsed * receipt2!.gasPrice;

            const expectedPremium2 = (initialPremium * BigInt(4)) / BigInt(10);
            const finalBalance2 = await ethers.provider.getBalance(underwriter2.address);
            expect(finalBalance2).to.equal(initialBalance2 + expectedPremium2 - gasUsed2);
        });

        it("Should allow borrower to increase premium and underwriters to claim more", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("10") });

            // Initial claim
            await ghostBuffer.connect(underwriter1).claimPremium();

            // Increase premium
            const addition = ethers.parseEther("0.5");
            await ghostBuffer.connect(borrower).increasePremium({ value: addition });

            const initialBalance = await ethers.provider.getBalance(underwriter1.address);
            const tx = await ghostBuffer.connect(underwriter1).claimPremium();
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(underwriter1.address);
            expect(finalBalance).to.equal(initialBalance + addition - gasUsed);
        });
    });

    describe("Borrower Self-Funding", function () {
        it("Should allow borrower to self-fund to reach minimum", async function () {
            await ghostBuffer.connect(underwriter1).deposit({ value: ethers.parseEther("8") });
            expect(await ghostBuffer.isActivated()).to.be.false;

            await ghostBuffer.connect(borrower).deposit({ value: ethers.parseEther("2") });
            expect(await ghostBuffer.isActivated()).to.be.true;

            // Borrower should be able to claim a share of their own premium (20%)
            const initialPremiumAmount = await ghostBuffer.totalPremium();
            const expectedShare = (initialPremiumAmount * BigInt(2)) / BigInt(10);

            const initialBalance = await ethers.provider.getBalance(borrower.address);
            const tx = await ghostBuffer.connect(borrower).claimPremium();
            const receipt = await tx.wait();
            const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

            const finalBalance = await ethers.provider.getBalance(borrower.address);
            expect(finalBalance).to.equal(initialBalance + expectedShare - gasUsed);
        });
    });
});
