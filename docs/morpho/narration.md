# Narration: Morpho Protection Lifecycle

This document narrates the end-to-end lifecycle of a "Coinbase-to-Morpho" loan protected by Liquidax.

---

## 🏗️ Step 1: Open Morpho Position
Alice (Borrower) has **10 cbETH**. She opens a position in the `cbETH/USDC` market on Morpho Blue (Base).
- **Collateral**: 10 cbETH (Value: ~$25,000)
- **Debt**: 20,000 USDC
- **Current LTV**: 80%
- **Liquidation LTV (LLTV)**: 86%
- **Health Factor (HF)**: $0.86 / 0.80 = 1.075$

## 🛡️ Step 2: Deploy Morpho-Peglock
Bob (Sentinel) deploys the `MorphoProtectionContract` configured for Alice's position and the `cbETH/USDC` market.
- **Target LTV**: 82% (The safety threshold to restore to)
- **Status**: `UNFUNDED`

## 💰 Step 3: Fund Ghost Buffer
Bob deposits **2 cbETH** into the contract's Ghost Buffer.
- **Buffer Capacity**: 2 cbETH Sitting idle, ready for emergency injection.
- **Status**: `PROTECTED`

## 📉 Step 4: Market Crash (The Breach)
A sudden market dip drops the price of cbETH by 10%.
- **New cbETH Value**: ~$22,500
- **LTV**: $20,000 / 22,500 = 88.8\%$ (Breached 86% LLTV)
- **Health Factor**: $0.86 / 0.888 = 0.96$ (Liquidatable!)

## 🚑 Step 5: Sentinel Rescue
The Liquidax Sentinel detects the breach. It triggers `protect()` on the `MorphoProtectionContract`.
- **Action**: Contract calls `morpho.supplyCollateral(amount, alice, ...)` using the Ghost Buffer funds.
- **Injection**: ~1 cbETH injected into Alice's vault.

## 🏁 Step 6: Final Verification
Alice's position is restored to safety.
- **New Collateral**: 11 cbETH (Value: ~$24,750)
- **New LTV**: $20,000 / 24,750 = 80.8\%$
- **Health Factor**: $0.86 / 0.808 = 1.06$ (Safe from liquidation)

---

### Comparison: Morpho vs MakerDAO
- **Permission**: Unlike MakerDAO, Alice does **not** need to transfer ownership of her position to the Peglock. Morpho allows anyone to `supplyCollateral` on her behalf.
- **Speed**: Transactions on Base are finalized in seconds, ensuring the rescue happens before liquidators can strike.
