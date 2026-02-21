# Simulation Log: Instant Funding Mode (Verified)

This document records a successful end-to-end simulation of the **Instant Mode** funding and protection mechanism.

## Phase 1: Infrastructure & Actor Setup
Created three actors with initial ETH funding and established a stable price of $2500 per ETH.

### Execution & Output:
```bash
npx hardhat actor create --name alice --role borrower --funding 50 --scenario instant-v2.json --network localnet
npx hardhat actor create --name bob --role underwriter --funding 50 --scenario instant-v2.json --network localnet
npx hardhat actor create --name dave --role underwriter --funding 50 --scenario instant-v2.json --network localnet
npx hardhat oracle update --price 2500 --scenario instant-v2.json --network localnet
```

```text
[INFO] Creating actor alice with role borrower in scenario instant-v2.json...
[INFO] Funding alice at 0xC72fb362484402B7b9952934791Fac4e6AbdF333 with 50 ETH...
[SUCCESS] Actor alice created and funded!

[INFO] Creating actor bob with role underwriter in scenario instant-v2.json...
[INFO] Funding bob at 0x4F7dF7D9591822Af2FB415626AeDA8A77845dF83 with 50 ETH...
[SUCCESS] Actor bob created and funded!

[INFO] Creating actor dave with role underwriter in scenario instant-v2.json...
[INFO] Funding dave at 0x4DD33469b00067b15Cd8FB21751965258Bc2752C with 50 ETH...
[SUCCESS] Actor dave created and funded!

[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## Phase 2: Liquidity Generation (MakerDAO)
Each actor borrowed 10,000 DAI from MakerDAO to fund the pool and provide a buffer.

### Execution & Output:
```bash
npx hardhat loan open --actor alice --eth 20 --dai 10000 --scenario instant-v2.json --network localnet
npx hardhat loan open --actor bob --eth 20 --dai 10000 --scenario instant-v2.json --network localnet
npx hardhat loan open --actor dave --eth 20 --dai 10000 --scenario instant-v2.json --network localnet
```

```text
[INFO] Captured CDP ID: 32011 (alice)
[INFO] Captured CDP ID: 32012 (bob)
[INFO] Captured CDP ID: 32013 (dave)
[SUCCESS] New DAI Balance: 10000.0 DAI for all actors
```

## Phase 3: Pool Deployment & Collective Underwriting
Bob deployed the `InstantUnderwriterPool`, and both Bob and Dave staked 5,000 DAI to provide backstop liquidity.

### Execution & Output:
```bash
npx hardhat pool deploy --actor bob --scenario instant-v2.json --network localnet
npx hardhat pool stake --actor bob --amount 5000 --scenario instant-v2.json --network localnet
npx hardhat pool stake --actor dave --amount 5000 --scenario instant-v2.json --network localnet
```

```text
[SUCCESS] InstantUnderwriterPool deployed at: 0xef13E95c7C496eAE404c933Ae11cF0c52319661e

[INFO] bob staking 5000 DAI in pool...
[SUCCESS] Successfully staked 5000 DAI in pool

[INFO] dave staking 5000 DAI in pool...
[SUCCESS] Successfully staked 5000 DAI in pool
```

## Phase 4: Instant Protection Activation
Alice set up her Peglock infrastructure in `Instant` mode and purchased 1000 DAI of liquidity.

### Execution & Output:
```bash
# Deploy protection contract
npx hardhat peglock deploy --borrower alice --actor bob --model Instant --scenario instant-v2.json --network localnet

# Transfer Vault 32011 to Peglock
npx hardhat loan peglock --actor alice --scenario instant-v2.json --network localnet

# Purchase 1000 DAI buffer (Instant Activation)
npx hardhat pool buy --actor alice --amount 1000 --duration 604800 --scenario instant-v2.json --network localnet
```

```text
[SUCCESS] MakerProtectionContract deployed at: 0xeeaDa915b06d0addFfb4B706782b21C03C63De51 by bot bob
[SUCCESS] Vault 32011 protected! Ownership transferred to 0xeeaDa915b06d0addFfb4B706782b21C03C63De51

[INFO] Price for 1000 DAI buffer over 604800s is 0.01 ETH
[INFO] alice purchasing protection from pool...
[SUCCESS] Protection purchased and GhostBuffer funded!
```

### Verification (Introspection):
```bash
npx hardhat loan introspect --borrower alice --scenario instant-v2.json --network localnet
```

```text
[INFO] --- Loan Introspect: alice (CDP: 32011) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Peglock: 0xeeaDa915b06d0addFfb4B706782b21C03C63De51
[INFO] Buffer: 1000.00 DAI
[INFO] Collateral: 20.0000 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] Price (ETH/DAI): $2500.00
[INFO] Health Factor: 3.4483
```

## Phase 5: Market Crash & Bot Rescue
Simulated a price drop to $750. Alice's Health Factor dropped to 1.0345 (near liquidation). Bob triggered the rescue operation.

### Execution & Output:
```bash
# Market Crash
npx hardhat oracle update --price 750 --scenario instant-v2.json --network localnet

# Introspect after crash
npx hardhat loan introspect --borrower alice --scenario instant-v2.json --network localnet

# Rescue Operation
npx hardhat peglock execute --borrower alice --actor bob --scenario instant-v2.json --network localnet
```

```text
[INFO] Updated price to: 750.00
[INFO] Health Factor: 1.0345 (Warning level!)

[INFO] Bot bob triggers protection for alice...
[INFO] Tx hash: 0xa4b88cb296ce4c3154dd7ca05950bc92738da6c214f277211da2818b9361307a
[SUCCESS] Top-up transaction successful for alice!
```

### Final Result (Introspection):
```bash
npx hardhat loan introspect --borrower alice --scenario instant-v2.json --network localnet
```

```text
[INFO] --- Loan Introspect: alice (CDP: 32011) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Buffer: 0.00 DAI (Fully utilized)
[INFO] Debt (approx): 9000.00 DAI (Reduced from 10000)
[INFO] Health Factor: 1.1494 (Restored from 1.0345)
```
> [!SUCCESS]
> The **Instant Mode** allowed for immediate protection without waiting for crowd-funding. The pool successfully deployed assets to the GhostBuffer, and the bot successfully used those assets to prevent liquidation during a flash crash.
