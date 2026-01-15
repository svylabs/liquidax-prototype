# Liquidax Protocol Simulation (V3): High-Fidelity Walkthrough

This document narrates a complete lifecycle of a Liquidax-protected loan. It is designed to be verbose and educational, showing every command and the resulting state change of the system.

---

## 🏗️ Step 1: Create Actors
We begin by creating our two primary participants:
1.  **Alice (Borrower)**: A user who wants to leverage their ETH but fears liquidation.
2.  **Bob (Sentinel/Underwriter)**: A professional bot operator who provides liquidity and monitoring services.

### Command
```bash
npx hardhat actor create --name alice --role borrower --funding 30 --scenario full-sim-v3.json --network localnet
npx hardhat actor create --name bob --role bot --funding 20 --scenario full-sim-v3.json --network localnet
```

### Explanation
We initialize two new Ethereum wallets on the local network. Alice starts with 30 ETH (her capital) and Bob starts with 20 ETH.

### Result
*   **Alice (Borrower)**: `0x9bcCC38Ea4ce07C41ae1790DE1Bbf68B41b893Ad` (30 ETH)
*   **Bob (Sentinel)**: `0x0b13Ada4D3C885269D5f5d5890B278de0420bf92` (20 ETH)

---

## 📈 Step 2: Initialize Stable Price
Before Alice opens her loan, we ensure the market is in a stable, healthy state.

### Command
```bash
npx hardhat oracle update --price 2500 --scenario full-sim-v3.json --network localnet
```

### Explanation
We set the Oracle price of ETH to **$2500**. This baseline allows us to calculate clear health margins as the simulation progresses.

---

## 🏦 Step 3: Alice Opens a Vault
Alice decides to borrow 10,000 DAI by locking up 20 of her ETH.

### Command
```bash
npx hardhat loan open --actor alice --eth 20 --dai 10000 --scenario full-sim-v3.json --network localnet
```

### Explanation
Alice interacts with MakerDAO to create a Vault (CDP). She deposits **20 ETH** as collateral and draws **10,000 DAI** of debt. This is a very safe position at $2500/ETH.

---

## 🔍 Step 4: Initial Introspection
We check the state of the loan immediately after creation.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Status: ⚠️ UNPROTECTED
[INFO] Collateral: 20.0000 ETH
[INFO] Debt (approx): 10000.00 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $2500.00
[INFO] CR: 500.00%
[INFO] Liquidation Price: ~$725.00
[INFO] Safety: Min Safe Buffer = 7.5862 ETH
```

### Analysis
Alice has a healthy **500% Collateral Ratio**. Her **Liquidation Price is $725**. The "Min Safe Buffer" tells us that if Alice wants protection, Bob needs to have ~7.59 ETH ready in his buffer to restore her to 200% CR during a crash.

---

## 🛡️ Step 5: Deploy Protection Infrastructure
Bob prepares the safety net for Alice by deploying a dedicated Protection Contract (Peglock).

### Command
```bash
npx hardhat peglock deploy --borrower alice --actor bob --ratio 200 --scenario full-sim-v3.json --network localnet
```

### Explanation
Bob deploys a smart contract that will act as the "Guardian" of Alice's Vault. He configures it with a **target ratio of 200%**.

---

## 🔍 Step 6: Post-Deployment Introspection
We check the status before activating the protection.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Status: ⚠️ UNPROTECTED
[INFO] Peglock: 0x85f8E651d5c3BA344db5bAfd4aD4bC2b4514A2E9
[INFO] Buffer: 0.0000 ETH
```

---

## 🔑 Step 7: Activate Protection
Alice transfers her vault ownership to the Peglock contract.

### Command
```bash
npx hardhat loan peglock --actor alice --scenario full-sim-v3.json --network localnet
```

### Explanation
Alice transfers her Vault (CDP #30420) to the Peglock contract, giving it the permission to manage her safety band during emergencies.

---

## 🔍 Step 8: Post-Activation Introspection
Verification that Alice is now officially protected.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Peglock: 0x85f8E651d5c3BA344db5bAfd4aD4bC2b4514A2E9
```

---

## 💰 Step 9: Fund Ghost Buffer
Bob makes the safety net "live" by depositing liquidity.

### Command
```bash
npx hardhat buffer deposit --actor bob --borrower alice --amount 10 --scenario full-sim-v3.json --network localnet
```

### Explanation
Bob deposits **10 ETH** into the contract. This sits ready to be injected if Alice's health ratio drops.

---

## 🔍 Step 10: Post-Funding Introspection
Verification of the safety margin.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Buffer: 10.0000 ETH
[INFO] Price (ETH/DAI): $2500.00
[INFO] Safety: Min Safe Buffer = 7.5862 ETH
```

---

## 📉 Step 11: Market Slump
Market conditions deteriorate slightly. Price drops to $1500.

### Command
```bash
npx hardhat oracle update --price 1500 --scenario full-sim-v3.json --network localnet
```

---

## 🔍 Step 12: Post-Slump Introspection
Checking health at $1500.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Price (ETH/DAI): $1500.00
[INFO] CR: 300.00%
```

---

## 📉 Step 13: Flash Crash Breach
A sudden panic takes the price to **$800**.

### Command
```bash
npx hardhat oracle update --price 800 --scenario full-sim-v3.json --network localnet
```

---

## 🔍 Step 14: Post-Crash Introspection (The Breach)
Alice's health is now in the danger zone.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Price (ETH/DAI): $800.00
[INFO] CR: 160.00%
[INFO] Liquidation Price: ~$725.00
```

### Analysis
Alice is at **160% CR**, dangerously close to the 150% liquidation line.

---

## 🚑 Step 15: Executing Rescue
The Sentinel (Bob) detects the breach and triggers the top-up.

### Command
```bash
npx hardhat peglock execute --actor bob --borrower alice --scenario full-sim-v3.json --network localnet
```

### Explanation
The Sentinel detects the breach and injects ETH from the Ghost Buffer.

---

## 🏁 Step 16: Final Verification
The outcome of the rescue.

### Command
```bash
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```

### Introspection Output
```text
[INFO] --- Loan Introspect: alice (CDP: 30420) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Buffer: 6.6667 ETH
[INFO] Collateral: 23.3333 ETH (+3.3333 ETH injected)
[INFO] Price (ETH/DAI): $800.00
[INFO] CR: 186.67%
[INFO] Liquidation Price: ~$621.43
```

### Final Conclusion
The protocol worked! Alice's liquidation price dropped from **$725 to $621**.
