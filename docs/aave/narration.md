# Narration: AAVE V3 Protection Lifecycle

This document narrates the end-to-end lifecycle of an AAVE V3 loan protected by Liquidax, demonstrating how the Ghost Buffer prevents liquidation during a market crash.

---

## 🏗️ Step 1: Alice Opens an AAVE Position
Alice deposits **10 WETH** into AAVE V3 on Base and borrows **15,000 USDC**.
- **Collateral**: 10 WETH (Price: $2,500 | Value: $25,000)
- **Debt**: 15,000 USDC
- **Liquidation Threshold (LT)**: 85%
- **Current Health Factor (HF)**: $\frac{25,000 \times 0.85}{15,000} = 1.41$ (Very Safe)

## 🛡️ Step 2: Deploy AAVE-Peglock
Bob (Sentinel) deploys the `AaveProtectionContract` for Alice's position.
- **Target Health Factor**: 1.15 (The safety level to restore to)
- **Status**: `UNFUNDED`
- **Mechanism**: The contract uses AAVE's `supply(asset, amount, onBehalfOf, ...)` to inject collateral.

## 💰 Step 3: Fund Ghost Buffer
Bob deposits **2 WETH** into the contract's Ghost Buffer.
- **Buffer Capacity**: 2 WETH ($5,000)
- **Status**: `PROTECTED`

## 📉 Step 4: Market Crash (The Breach)
ETH price flash-crashes by 35%, dropping from $2,500 to **$1,600**.
- **New Collateral Value**: $16,000
- **New Health Factor**: $\frac{16,000 \times 0.85}{15,000} = 0.906$
- **Status**: ⚠️ **BREACHED** (HF < 1.0, Alice is now liquidatable)

## 🚑 Step 5: Sentinel Rescue
The Liquidax Sentinel detects the HF drop below 1.0. It immediately triggers the `protect()` function on the `AaveProtectionContract`.
- **Action**: The contract injects **1.5 WETH** from the Ghost Buffer into Alice's AAVE position.
- **Injection Value**: $2,400

## 🏁 Step 6: Final Verification
Alice's position is restored to a safe Health Factor before any liquidator can process the transaction.
- **New Collateral Balance**: 11.5 WETH (Value: $18,400)
- **New Health Factor**: $\frac{18,400 \times 0.85}{15,000} = 1.04$
- **Result**: Alice is saved. She still owes 15,000 USDC, but her position is stable at the new price floor.

---

### Key Takeaways: AAVE vs MakerDAO
- **No Ownership Transfer**: Unlike MakerDAO, Alice does **not** need to transfer her "Vault" to the Peglock. AAVE is more permissive, allowing the Ghost Buffer to protect her "on her behalf."
- **HF Precision**: AAVE's Health Factor allows for very precise protection triggers, enabling Liquidax to operate with tighter margins and higher capital efficiency.
