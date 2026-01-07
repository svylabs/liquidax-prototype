import { network, ethers } from "hardhat";

export async function resetFork() {
  const url = process.env.MAINNET_RPC_URL!;
  const blockNumber = process.env.FORK_BLOCK_NUMBER
    ? Number(process.env.FORK_BLOCK_NUMBER)
    : undefined;

  await network.provider.request({
    method: "hardhat_reset",
    params: [
      {
        forking: {
          jsonRpcUrl: url,
          blockNumber,
        },
      },
    ],
  });
}

export async function setBalance(addr: string, eth: string) {
  const wei = ethers.parseEther(eth);
  await network.provider.send("hardhat_setBalance", [
    addr,
    "0x" + wei.toString(16),
  ]);
}
