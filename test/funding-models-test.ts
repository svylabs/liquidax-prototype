import { expect } from "chai";
import { ethers, network } from "hardhat";

describe("GhostBuffer Funding Models", function () {
    let dai: any;
    let borrower: any;
    let underwriter1: any;
    let underwriter2: any;
    let pool: any;
    let GhostBuffer: any;

    beforeEach(async function () {
        [borrower, underwriter1, underwriter2, pool] = await ethers.getSigners();

        const MockDAI = await ethers.getContractFactory("MockDAI");
        dai = await MockDAI.deploy();
        await dai.waitForDeployment();

        GhostBuffer = await ethers.getContractFactory("GhostBuffer");

        // Mint some tokens
        await dai.mint(underwriter1.address, ethers.parseEther("1000"));
        await dai.mint(underwriter2.address, ethers.parseEther("1000"));
        await dai.mint(pool.address, ethers.parseEther("5000"));
    });

    it("should verify FillOrKill strategy", async function () {
        const fillDuration = 3600; // 1 hour
        const minBuffer = ethers.parseEther("1000");

        const buffer = await GhostBuffer.connect(borrower).deploy(
            borrower.address, fillDuration, minBuffer, await dai.getAddress(), 0 // 0 = FillOrKill
        );
        await buffer.waitForDeployment();

        // Underwriter 1 deposits 400
        await dai.connect(underwriter1).approve(await buffer.getAddress(), ethers.parseEther("400"));
        await buffer.connect(underwriter1).deposit(ethers.parseEther("400"));
        expect(await buffer.isActivated()).to.be.false;

        // Underwriter 2 deposits 600
        await dai.connect(underwriter2).approve(await buffer.getAddress(), ethers.parseEther("600"));
        await buffer.connect(underwriter2).deposit(ethers.parseEther("600"));

        expect(await buffer.isActivated()).to.be.true;
        expect(await buffer.totalBuffer()).to.equal(minBuffer);
        expect(await buffer.fundingModel()).to.equal(0);
    });

    it("should verify Instant strategy", async function () {
        const fillDuration = 3600;
        const minBuffer = ethers.parseEther("1000");

        // Deployed by Pool with Instant model
        const buffer = await GhostBuffer.connect(pool).deploy(
            borrower.address, fillDuration, minBuffer, await dai.getAddress(), 1 // 1 = Instant
        );
        await buffer.waitForDeployment();

        // Pool deposits full amount instantly
        await dai.connect(pool).approve(await buffer.getAddress(), minBuffer);
        await buffer.connect(pool).deposit(minBuffer);

        expect(await buffer.isActivated()).to.be.true;
        expect(await buffer.fundingModel()).to.equal(1);
    });

    it("should allow withdrawal if FOK fails", async function () {
        const fillDuration = 3600;
        const minBuffer = ethers.parseEther("1000");

        const buffer = await GhostBuffer.connect(borrower).deploy(
            borrower.address, fillDuration, minBuffer, await dai.getAddress(), 0
        );
        await buffer.waitForDeployment();

        await dai.connect(underwriter1).approve(await buffer.getAddress(), ethers.parseEther("400"));
        await buffer.connect(underwriter1).deposit(ethers.parseEther("400"));

        // Fast forward time
        await network.provider.send("evm_increaseTime", [fillDuration + 1]);
        await network.provider.send("evm_mine");

        expect(await buffer.isActivated()).to.be.false;

        // Underwriter withdraws
        const before = await dai.balanceOf(underwriter1.address);
        await buffer.connect(underwriter1).withdraw();
        const after = await dai.balanceOf(underwriter1.address);

        expect(after - before).to.equal(ethers.parseEther("400"));
    });
});
