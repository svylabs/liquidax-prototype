# Liquidax Prototype - MakerDAO Vault Protection

Liquidax is a prototype for automated liquidation protection on MakerDAO. It monitors the Collateral Ratio (CR) of a Maker Vault and automatically tops it up using a pre-funded "Ghost Buffer" if the ratio drops below a user-defined target.

## Overview

High-leverage positions in MakerDAO face the risk of liquidation during sharp market crashes. Liquidax solves this by allowing users to:
1. **Create/Transfer a Vault**: Link a Maker Vault (CDP) to a `ProtectionContract`.
2. **Fund a Ghost Buffer**: Deposit ETH or DAI into a buffer that is only used when the Vault's safety is at risk.
3. **Automated Protection**: The `ProtectionContract` can be triggered by anyone (automated bot or liquidator) to restore the Vault's Collateral Ratio.

## Getting Started

### Prerequisites

- Node.js (v18+ recommended)
- `npm` or `yarn`
- **Foundry (Anvil)**: Required for the local testnet.
  ```bash
  curl -L https://foundry.paradigm.xyz | bash
  foundryup
  ```

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env` file with the following variables for mainnet forking:

```env
MAINNET_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
PRIVATE_KEY=0x... # Your private key for local interactions
```

## Running the Project

### Compilation

```bash
npx hardhat compile
```

### Tests

Run the integrated tests for deployment and basic functionality:

```bash
npx hardhat test test/protection-contract-test.ts
```

### Crash Simulation

Run the simulation test where we manipulate the MakerDAO oracle price to trigger protection:

```bash
npx hardhat test test/protection-simulation-test.ts
```

To quickly create a Maker Vault, deposit ETH as collateral, and borrow DAI on your local network:

1. Ensure `localnet:start` is running.
2. Run the task (pass arguments for ETH and DAI):
   ```bash
   npx hardhat maker:borrow --eth 10 --dai 10000 --network localnet
   ```

> [!NOTE]
> MakerDAO has a "dust limit" (minimum debt). On this fork, trying to borrow less than ~10,000 DAI may cause the transaction to revert.

This script will:
- Identify or create a `DSProxy` for your wallet.
- Execute a bundled action to open a vault, lock ETH, and draw DAI.
- Output your new DAI balance.

## Local Testnet & Metamask

To run a local persistent testnet that you can connect to with Metamask:

1. **Prepare the Initial State**:
   This will fork mainnet at the specified block and dump the state to `.anvil-state.json`.
   ```bash
   npm run localnet:prepare
   ```

2. **Start the Network**:
   This will load the state from the previous step and continue persisting changes.
   ```bash
   npm run localnet:start
   ```

3. **Connect Metamask**:
   - **RPC URL**: `http://127.0.0.1:8545`
   - **Chain ID**: `31337` (Anvil default)
   - **Currency Symbol**: `ETH`
   - **Import Accounts**: Use one of the private keys printed in the terminal when you run `localnet:start`.

> [!TIP]
> Since this is a fork of mainnet, you can interact with any mainnet protocol (Maker, Aave, Uniswap) using local simulated funds.

## Price Manipulation

You can easily manipulate the Maker oracle price on your local network to test the protection mechanism:

- **Drop price by 10%**:
  ```bash
  npm run price:update -- --drop 10
  ```
- **Increase price by 20%**:
  ```bash
  npm run price:update -- --increase 20
  ```
- **Set a specific price**:
  ```bash
  npm run price:update -- --price 2500
  ```

This script updates the `Vat` storage directly, bypassing the need for complex oracle feeders.

## MakerDAO Interaction Deep Dive

This sections details how the prototype interacts with the core MakerDAO protocol.

### Vault Management

Maker Vaults (CDPs) in this prototype are managed through a layered architecture:

1. **DSProxy**: A user-owned smart contract proxy that executes multiple actions in a single transaction. This is standard for most MakerDAO interfaces.
2. **ProxyActions**: A library contract used by `DSProxy` to bundle common vault operations like:
    - `open`: Creates a new CDP for a specific `ilk` (collateral type).
    - `lockETHAndDraw`: A combined action that locks ETH collateral and draws DAI debt.
3. **CDPManager**: The registry and controller for all CDPs. We use its `give` function to transfer vault ownership to the `ProtectionContract`.

### Price & Liquidation Math

The `ProtectionContract` computes prices directly from the Maker `Vat` and `Spotter` contracts to avoid dependencies on external oracles that may have access controls.

#### 1. Current ETH Price
The price is derived from three parameters:
- `spot`: The liquidation price of the collateral (from `Vat`).
- `mat`: The liquidation ratio (e.g., 1.5 for 150%) (from `Spotter`).
- `par`: The DAI price adjustment (usually 1WAD) (from `Spotter`).

**Formula:**
```solidity
currentPrice = (spot * mat) / par
```
*Note: All values are in **RAY** (10^27) precision.*

#### 2. Liquidation Price
The liquidation price is stored directly in the `Vat` as the `spot` value for a given `ilk`. It represents the price (in DAI per collateral unit) below which the vault becomes liquidatable.

#### 3. Collateral Ratio (CR)
The CR is calculated by comparing the value of the collateral to the value of the debt:
```solidity
totalCollateralValue = ink * currentPrice
totalDebtValue = art * rate
currentCR = (totalCollateralValue * 100) / totalDebtValue
```
Where:
- `ink`: Collateral amount in the vault (WAD).
- `art`: Normalized debt (WAD).
- `rate`: Accumulator for stability fees (RAY).

### Protection Mechanism

The `ProtectionContract` stores the `cdpId` and a `targetCollateralRatio`. 

#### The Ghost Buffer
The `GhostBuffer` is a data structure designed to track liquidity earmarked for safety:
```solidity
struct GhostBuffer {
    uint256 totalDeposited; // Aggregate liquidity provided
    uint256 totalUsed;      // Amount injected into the vault
    uint256 usageCount;     // Number of times protection was triggered
}
```

#### The `protect()` Function
When called:
1. It calculates the current Collateral Ratio.
2. If `currentCR < targetCollateralRatio`:
    - It calculates the required ETH to bring the vault back to the target.
    - **Safety Cap**: It limits the injection to **1/3** of the total buffer per call to prevent immediate exhaustion.
    - It wraps ETH into WETH and joins it into the Maker Vault's Urn via `GemJoin`.
    - It updates the vault state using `frob`.

## Project Structure

- `contracts/`: Solidity source files.
  - `ProtectionContract.sol`: Main logic for monitoring and protection.
  - `interfaces/`: MakerDAO and WETH interfaces.
- `tasks/`: Hardhat tasks for automation.
  - `price-update.ts`: Maker price manipulation tool.
- `test/`: Hardhat tests.
  - `protection-simulation-test.ts`: Complex scenario with simulated price crashes.
- `scripts/`: Utility scripts for debugging and slot discovery.
