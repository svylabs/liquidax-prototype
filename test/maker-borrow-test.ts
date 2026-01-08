import { expect } from "chai";
import { ethers } from "hardhat";
import { resetFork, setBalance } from "./helpers";
import {
  ICDP_MANAGER_ABI,
  IERC20_ABI,
  IPROXY_ACTIONS_ABI,
  IPROXY_REGISTRY_ABI,
  IDS_PROXY_ABI,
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

describe("Maker borrow (draw DAI) on mainnet fork", function () {
  beforeEach(async () => {
    await resetFork();
  });

  it("builds DSProxy -> open -> lockETHAndDraw -> receives DAI", async () => {
    const [user] = await ethers.getSigners();
    const userAddr = await user.getAddress();
    await setBalance(userAddr, "50");

    const dai = await ethers.getContractAt(IERC20_ABI, DAI, user);

    // 1) Get/build DSProxy
    const registry = await ethers.getContractAt(
      IPROXY_REGISTRY_ABI,
      PROXY_REGISTRY,
      user
    );

    let proxyAddr = await registry.proxies(userAddr);
    if (proxyAddr === ethers.ZeroAddress) {
      await (await registry.build()).wait();
      proxyAddr = await registry.proxies(userAddr);
    }

    const proxy = await ethers.getContractAt(
      IDS_PROXY_ABI,
      proxyAddr,
      user
    );

    const proxyActions = await ethers.getContractAt(
      IPROXY_ACTIONS_ABI,
      PROXY_ACTIONS,
      user
    );

    // ------------------------------------------------------------------
    // 2) OPEN VAULT (this returns cdpId, but DSProxy hides return values)
    // ------------------------------------------------------------------

    const openCalldata =
      proxyActions.interface.encodeFunctionData("open", [
        CDP_MANAGER,
        ILK_ETH_A,
        proxyAddr, // IMPORTANT: usr MUST be the proxy itself
      ]);

    // Use staticCall to read the return value
    const cdpBytes32 = await proxy.execute.staticCall(
      PROXY_ACTIONS,
      openCalldata,
      { gasLimit: 8_000_000 }
    );

    const cdpId = BigInt(cdpBytes32);
    console.log(cdpId)
    expect(cdpId).to.be.gt(0n);

    for (const [name, addr] of Object.entries({
      PROXY_ACTIONS,
      PROXY_REGISTRY,
      CDP_MANAGER,
      MCD_JUG,
      MCD_JOIN_ETH_A,
      MCD_JOIN_DAI,
    })) {
      const code = await ethers.provider.getCode(addr);
      if (code === "0x") throw new Error(`${name} has no code at this fork block: ${addr}`);
    }

    // Actually execute the transaction
    await (
      await proxy.execute(PROXY_ACTIONS, openCalldata, {
        gasLimit: 8_000_000,
      })
    ).wait();

    // ------------------------------------------------------------------
    // 3) LOCK ETH + DRAW DAI
    // ------------------------------------------------------------------

    const drawDai = ethers.parseEther("10000");
    const lockEth = ethers.parseEther("10");

    const lockDrawCalldata =
      proxyActions.interface.encodeFunctionData("lockETHAndDraw", [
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

    // ------------------------------------------------------------------
    // 4) ASSERTIONS
    // ------------------------------------------------------------------

    const daiBal = await dai.balanceOf(userAddr);
    expect(daiBal).to.be.gte(drawDai);
  });

});
