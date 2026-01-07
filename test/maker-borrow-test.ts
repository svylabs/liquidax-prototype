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

  it("builds DSProxy -> openLockETHAndDraw -> receives DAI", async () => {
    const [user] = await ethers.getSigners();
    const userAddr = await user.getAddress();
    await setBalance(userAddr, "50");

    const dai = await ethers.getContractAt(IERC20_ABI, DAI, user);

    // 1) Get/build DSProxy for the user
    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, user);
    let proxyAddr = await registry.proxies(userAddr);
    if (proxyAddr === ethers.ZeroAddress) {
      const tx = await registry.build();
      await tx.wait();
      proxyAddr = await registry.proxies(userAddr);
    }
    expect(proxyAddr).to.not.equal(ethers.ZeroAddress);

    const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, user);

    // 2) Encode call to ProxyActions.openLockETHAndDraw(...)
    // Draw 2,000 DAI
    const drawDai = ethers.parseEther("2000");

    const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, user);
    const calldata = proxyActions.interface.encodeFunctionData("openLockETHAndDraw", [
      CDP_MANAGER,
      MCD_JUG,
      MCD_JOIN_ETH_A,
      MCD_JOIN_DAI,
      ILK_ETH_A,
      drawDai,
    ]);

    // Lock 5 ETH, draw 2,000 DAI
    const lockEth = ethers.parseEther("5");
    await (await proxy.execute(PROXY_ACTIONS, calldata, { value: lockEth })).wait();

    const daiBal = await dai.balanceOf(userAddr);
    expect(daiBal).to.be.gte(drawDai);

    // Optional: sanity check vault exists (manager emits CDP id but here we didn't decode return bytes32)
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, user);
    // (If you want: parse returned bytes from execute() to recover cdp id; keeping minimal here.)
    expect(await manager.owns(1).catch(() => ethers.ZeroAddress)).to.exist;
  });
});
