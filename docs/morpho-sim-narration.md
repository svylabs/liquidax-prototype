# Morpho Protection Simulation Narration

This document narrates the execution of a Liquidax-protected Morpho Blue loan simulation.

---

## 🏗️ Step 1: Create Actors
We initialize the borrower and the sentinel.
```bash
npx hardhat actor create --name alice --role borrower --funding 30 --scenario morpho-sim.json --network localnet
npx hardhat actor create --name bob --role bot --funding 20 --scenario morpho-sim.json --network localnet
```

## 🏦 Step 2: Open Morpho Position
Alice deposits 10 cbETH and borrows 20,000 USDC.
```bash
npx hardhat morpho open --actor alice --collateral 10 --debt 20000 --scenario morpho-sim.json --network localnet
```

## 🛡️ Step 3: Deploy Protection
Bob deploys the protection contract for Alice's position.
```bash
npx hardhat morpho deploy --borrower alice --targetHf 1.1 --scenario morpho-sim.json --network localnet
```

## 💰 Step 4: Fund Ghost Buffer
Alice deposits 2 cbETH into the Ghost Buffer for her protection.
```bash
npx hardhat buffer deposit --actor alice --borrower alice --amount 2 --scenario morpho-sim.json --network localnet
```

## 🔍 Step 5: Initial Introspection
Check the health factor and buffer state.
```bash
npx hardhat morpho introspect --borrower alice --scenario morpho-sim.json --network localnet
```
**Expected Output Samples:**
- Health Factor: 1.0750
- Buffer: 2.0000 cbETH

## 📉 Step 6: Market Crash (Simulated)
Simulate a price drop that breaches the health factor.
```bash
npx hardhat oracle update --drop 10 --scenario morpho-sim.json --network localnet
```

## 🔍 Step 7: Post-Crash Introspection
Verify that the position is now at risk.
```bash
npx hardhat morpho introspect --borrower alice --scenario morpho-sim.json --network localnet
```
**Expected Output Samples:**
- Status: 🔴 LIQUIDATABLE
- Health Factor: 0.9600

## 🚑 Step 8: Execute Rescue
The Sentinel triggers the rescue operation.
```bash
npx hardhat morpho execute --borrower alice --scenario morpho-sim.json --network localnet
```

## 🔍 Step 9: Final Introspection
Verify health factor restoration.
```bash
npx hardhat morpho introspect --borrower alice --scenario morpho-sim.json --network localnet
```
**Expected Output Samples:**
- Status: 🛡️ PROTECTED
- Health Factor: 1.0600
- Buffer: 1.0000 cbETH (1.0000 cbETH used for top-up)
