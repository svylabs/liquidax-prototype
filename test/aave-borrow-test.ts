import { expect } from "chai";
import { ethers } from "hardhat";
import { resetFork, setBalance } from "./helpers";
import { IAAVE_POOL_ABI, IERC20_ABI, IWETH_ABI } from "./abis";
import { AAVE_POOL, USDC, WETH } from "./addresses";

describe("Aave v3 borrow on mainnet fork", function () {
  beforeEach(async () => {
    await resetFork();
  });

  it("wraps ETH -> supplies WETH -> borrows USDC (variable)", async () => {
    const [user] = await ethers.getSigners();
    await setBalance(await user.getAddress(), "50");

    const weth = await ethers.getContractAt(IWETH_ABI, WETH, user);
    const usdc = await ethers.getContractAt(IERC20_ABI, USDC, user);
    const pool = await ethers.getContractAt(IAAVE_POOL_ABI, AAVE_POOL, user);

    // Wrap 10 ETH -> WETH
    await (await weth.deposit({ value: ethers.parseEther("10") })).wait();

    // Approve + Supply 10 WETH
    await (await weth.approve(AAVE_POOL, ethers.parseEther("10"))).wait();
    await (await pool.supply(WETH, ethers.parseEther("10"), await user.getAddress(), 0)).wait();

    const data1 = await pool.getUserAccountData(await user.getAddress());
    expect(data1.totalCollateralBase).to.be.gt(0n);

    // Borrow some USDC against WETH collateral
    // interestRateMode: 2 = variable
    const usdcAmount = 2_000n * 1_000_000n; // 2,000 USDC (6 decimals)
    await (await pool.borrow(USDC, usdcAmount, 2, 0, await user.getAddress())).wait();

    const usdcBal = await usdc.balanceOf(await user.getAddress());
    expect(usdcBal).to.be.gte(usdcAmount);

    const data2 = await pool.getUserAccountData(await user.getAddress());
    expect(data2.totalDebtBase).to.be.gt(0n);
    expect(data2.healthFactor).to.be.gt(1n);
  });
});
