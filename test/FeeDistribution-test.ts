import { expect } from "chai";
import { ethers } from "hardhat";
import { 
    InstantUnderwriterPool, 
    ERC20Mock, 
    GhostBuffer,
    SimpleDiscountRecoveryStrategy
} from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("InstantUnderwriterPool - Multi-Asset & Fees", function () {
    let pool: InstantUnderwriterPool;
    let dai: ERC20Mock;
    let weth: ERC20Mock;
    let vat: any;
    let spotter: any;
    let strategy: SimpleDiscountRecoveryStrategy;
    let owner: SignerWithAddress;
    let underwriter: SignerWithAddress;
    let borrower: SignerWithAddress;
    let bot: SignerWithAddress;
    let treasury: SignerWithAddress;

    const ILK = ethers.encodeBytes32String("ETH-A");

    beforeEach(async function () {
        [owner, underwriter, borrower, bot, treasury] = await ethers.getSigners();

        // Deploy Mocks
        const ERC20 = await ethers.getContractFactory("ERC20Mock");
        dai = await ERC20.deploy("DAI", "DAI");
        weth = await ERC20.deploy("WETH", "WETH");

        const Vat = await ethers.getContractFactory("VatMock");
        vat = await Vat.deploy();
        
        const Spotter = await ethers.getContractFactory("SpotterMock");
        spotter = await Spotter.deploy();

        const Treasury = await ethers.getContractFactory("ProtocolTreasuryMock");
        const treasuryMock = await Treasury.deploy();
        const treasuryAddr = await treasuryMock.getAddress();

        // Setup Pool
        const Pool = await ethers.getContractFactory("InstantUnderwriterPool");
        pool = await Pool.deploy(owner.address, await dai.getAddress(), await vat.getAddress(), await spotter.getAddress());
        
        // Setup Strategy
        const Strategy = await ethers.getContractFactory("SimpleDiscountRecoveryStrategy");
        strategy = await Strategy.deploy();

        await pool.setPricingParams(
            1500, // 15% APR
            8000, // 80% util
            20000, // 2x surge
            treasuryAddr,
            await strategy.getAddress()
        );

        // Funding
        await dai.mint(underwriter.address, ethers.parseUnits("10000", 18));
        await dai.connect(underwriter).approve(await pool.getAddress(), ethers.parseUnits("10000", 18));
        
        await dai.mint(borrower.address, ethers.parseUnits("1000", 18));
        await dai.connect(borrower).approve(await pool.getAddress(), ethers.parseUnits("1000", 18));

        // Setup Maker Price in mocks
        // Price = 2000 DAI/ETH
        await (vat as any).setIlk(ILK, 0, 0, ethers.parseUnits("2000", 27), 0, 0);
        await (spotter as any).setIlk(ILK, ethers.ZeroAddress, ethers.parseUnits("1.5", 27));
    });

    it("should allow staking and tracking principal", async function () {
        await pool.connect(underwriter).depositStake(ethers.parseUnits("1000", 18));
        expect(await pool.principal(underwriter.address)).to.equal(ethers.parseUnits("1000", 18));
        expect(await pool.shares(underwriter.address)).to.equal(ethers.parseUnits("1000", 18));
    });

    it("should distribute premiums and allow fee withdrawal", async function () {
        await pool.connect(underwriter).depositStake(ethers.parseUnits("1000", 18));
        
        await dai.mint(await pool.getAddress(), ethers.parseUnits("100", 18));
        
        const accrued = await pool.getAccruedFees(underwriter.address);
        expect(accrued).to.be.gt(0);
        
        const beforeBal = await dai.balanceOf(underwriter.address);
        await pool.connect(underwriter).withdrawFees();
        const afterBal = await dai.balanceOf(underwriter.address);
        
        expect(afterBal - beforeBal).to.be.closeTo(ethers.parseUnits("100", 18), ethers.parseUnits("1", 18));
        expect(await pool.principal(underwriter.address)).to.equal(ethers.parseUnits("1000", 18));
    });

    it("should handle multi-asset recovery and pro-rata withdrawal", async function () {
        await pool.connect(underwriter).depositStake(ethers.parseUnits("1000", 18));
        
        // Deploy a buffer
        const Buffer = await ethers.getContractFactory("GhostBuffer");
        const buffer = await Buffer.deploy(
            borrower.address,
            await pool.getAddress(),
            3600,
            3600 * 24,
            ethers.parseUnits("100", 18),
            await dai.getAddress(),
            1, // FundingModel: Instant
            1, // Mechanism: RepayDebt
            0, // Strategy: DynamicBand
            treasury.address
        );

        await weth.mint(await buffer.getAddress(), ethers.parseUnits("1", 18)); // 1 WETH = 2000 DAI
        
        // Impersonate buffer to approve pool for collateral
        const bufferAddr = await buffer.getAddress();
        await ethers.provider.send("hardhat_setBalance", [bufferAddr, "0x1000000000000000000"]);
        const bufferSigner = await ethers.getImpersonatedSigner(bufferAddr);
        await weth.connect(bufferSigner).approve(await pool.getAddress(), ethers.parseUnits("1", 18));

        await pool.distributeRecovery(
            bufferAddr,
            bot.address,
            0,
            ethers.parseUnits("1", 18),
            await weth.getAddress(),
            ethers.parseUnits("2000", 27)
        );

        expect(await weth.balanceOf(await pool.getAddress())).to.be.gt(0);
        
        const total = await pool.totalAssets();
        expect(total).to.be.gt(ethers.parseUnits("1000", 18));
        
        const shares = await pool.shares(underwriter.address);
        const beforeDAI = await dai.balanceOf(underwriter.address);
        const beforeWETH = await weth.balanceOf(underwriter.address);
        
        await pool.connect(underwriter).withdraw(shares);
        
        expect(await dai.balanceOf(underwriter.address)).to.be.gt(beforeDAI);
        expect(await weth.balanceOf(underwriter.address)).to.be.gt(beforeWETH);
    });

    it("should use pool's predefined strategy in GhostBuffer", async function () {
        const Buffer = await ethers.getContractFactory("GhostBuffer");
        const buffer = await Buffer.deploy(
            borrower.address,
            await pool.getAddress(),
            3600,
            3600 * 24,
            ethers.parseUnits("100", 18),
            await dai.getAddress(),
            1, // Instant
            1, // RepayDebt
            0, // Strategy: DynamicBand
            treasury.address
        );

        expect(await pool.recourseStrategy()).to.equal(await strategy.getAddress());
        
        // Fund pool
        await pool.connect(underwriter).depositStake(ethers.parseUnits("1000", 18));

        await dai.connect(borrower).approve(await pool.getAddress(), ethers.parseUnits("1000", 18));
        await pool.connect(borrower).requestLiquidity(ethers.parseUnits("100", 18), 3600 * 24, 3, await buffer.getAddress(), { value: ethers.parseEther("0.1") });
        
        await ethers.provider.send("evm_increaseTime", [3600 * 24 + 1]);
        await ethers.provider.send("evm_mine", []);

        await expect(buffer.connect(underwriter).emergencyExit("0x"))
            .to.emit(buffer, "EmergencyExitTriggered")
            .withArgs(underwriter.address, await strategy.getAddress());
    });
});
