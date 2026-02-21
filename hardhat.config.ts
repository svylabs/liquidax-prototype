import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import * as dotenv from "dotenv";
import "./tasks/price-update";
import "./tasks/maker-borrow";
import "./tasks/scopes";
import "./tasks/scenario-init";

dotenv.config();

const MAINNET_RPC_URL = process.env.MAINNET_RPC_URL || "";
const FORK_BLOCK_NUMBER = process.env.FORK_BLOCK_NUMBER
  ? Number(process.env.FORK_BLOCK_NUMBER)
  : undefined;

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: true
    },
  },
  networks: {
    hardhat: {
      forking: MAINNET_RPC_URL
        ? {
          url: MAINNET_RPC_URL,
          blockNumber: FORK_BLOCK_NUMBER,
        }
        : undefined,
    },
    localnet: {
      url: "http://127.0.0.1:8545",
    },
  },
};

export default config;
