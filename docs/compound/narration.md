# Narration: Compound III Protection Lifecycle

This document narrates the end-to-end lifecycle of a Compound III loan (Comet USDC Market) protected by the Liquidax Ghost Buffer.

---

## 🏗️ Step 1: Open Compound Position
Alice has **10 ETH**. She enters the Compound III USDC market on Base.
- **Collateral**: 10 ETH (Value: $25,000)
- **Debt**: 20,000 USDC
- **Liquidation Factor**: 90%
- **Current Collateral Value (Discounted)**: $25,000 \times 0.90 = $22,500
- **Health Factor**: $22,500 / 20,000 = 1.125$

## 🛡️ Step 2: Deploy Compound-Peglock
Bob (Sentinel) deploys the `CompoundProtectionContract` targeting Alice's account in the USDC market.
- **Target Health Factor**: 1.18
- **Status**: `UNFUNDED`
- **Internal Logic**: Uses `comet.supplyTo(alice, ETH, amount)` when a breach is detected.

## 💰 Step 3: Fund Ghost Buffer
Bob deposits **2 ETH** into the contract's Ghost Buffer.
- **Buffer Capacity**: 2 ETH ($5,000) sitting in reserve.
- **Status**: `PROTECTED`

## 📉 Step 4: Market Crash (The Breach)
ETH price drops by 15%, falling from $2,500 to **$2,125**.
- **New ETH Value**: $21,250
- **New Discounted Value**: $21,250 \times 0.90 = $19,125
- **New Health Factor**: $19,125 / 20,000 = 0.956$
- **Status**: ⚠️ **BREACHED** (Alice is now liquidatable)

## 🚑 Step 5: Sentinel Rescue
The Liquidax Sentinel detects the breach (< 1.0 HF). It triggers the `protect()` function on the `CompoundProtectionContract`.
- **Action**: The contract calls `supplyTo(alice, ETH, 1.0)` using funds from the Ghost Buffer.
- **Injection**: 1 ETH ($2,125) injected into Alice's account.

## 🏁 Step 6: Final Verification
Alice's position is restored to safety before the market liquidators can react.
- **New Total ETH**: 11 ETH (Value: $23,375)
- **New Discounted Value**: $23,375 \times 0.90 = $21,037.50
- **New Health Factor**: $21,037.50 / 20,000 = 1.052$
- **Result**: Alice is safe. The position is stable, and the threat of liquidation has been neutralized.

---

### Comparison: Compound vs Morpho
- **Direct Logic**: Like Morpho, Compound III allows the protection contract to supply directly "to" Alice's account, meaning Alice never loses control of her position.
- **Efficiency**: The "Comet" architecture of Compound III is extremely gas-efficient, making it one of the cheapest protocols to protect via Liquidax.
