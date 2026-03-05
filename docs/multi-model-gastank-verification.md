# Multi-Model Gastank & Protocol Fee Verification

This document provides a step-by-step verification of the end-to-end flow for both protection models (Collateral Injection and Debt Repayment) with the integrated **Bot Gastank** and **Protocol Fee** system.

## Verification Environment
- **Network**: Localnet (Hardhat Mainnet Fork)
- **Base Fee**: 0.01 ETH per protection
- **Bot Bounty**: 0.005 ETH per rescue drop

---

## Scenario A: Collateral Injection (loan_CI2)
**Goal**: Verify that a collateral injection trigger rewards the bot and decrements the treasury.

### 1. Protection Purchase (Funding)
Alice purchases protection for a 10 ETH vault with a 2 WETH buffer.
```bash
[INFO] Buying protection for loan 'loan_CI2' from Pool...
[INFO] Protocol Lease Fee: 0.01 ETH
[INFO] Bot Gastank funded with 1 drops.
[SUCCESS] Protection funded for loan 'loan_CI2' via GhostBuffer 0xac28...!
```

### 2. Market Crash & Rescue
Price is dropped to $1000. Bot triggers rescue.
```bash
[INFO] Bot Bot_G triggers protection for loan 'loan_CI2'...
[INFO] Wallet ETH balance: 10.0044 ETH
[INFO] Calling protect()...
[INFO] >>> INJECTED: 2.0 WETH into Vault
[SUCCESS] Rescued: 0.862 -> 1.034
[SUCCESS] Protection routine completed for loan 'loan_CI2'!
```

### 3. State Post-Rescue
- **Bot Balance**: `10.0091 ETH` (+0.0047 ETH net gain after gas) ✅
- **Treasury State**: Bounty stage decremented. ✅

---

## Scenario B: Repay Debt (loan_Gv4)
**Goal**: Verify debt repayment and bot reward, ensuring dust limits are bypassed with full repayment.

### 1. Protection Purchase (Funding)
Alice purchases protection for a 10 ETH vault with a 10,000 DAI buffer (oversized to ensure full repayment).
```bash
[INFO] Buying protection for loan 'loan_Gv4' from Pool...
[INFO] Protocol Lease Fee: 0.01 ETH
[INFO] Bot Gastank funded with 1 drops.
[SUCCESS] Protection funded for loan 'loan_Gv4' via GhostBuffer 0x2260...!
```

### 2. Market Crash & Rescue
Price is dropped to $1000. Bot triggers rescue.
```bash
[INFO] Bot Bot_G triggers protection for loan 'loan_Gv4'...
[INFO] Wallet ETH balance: 10.0044 ETH
[INFO] Calling protect()...
[INFO] >>> REPAID: 8000.0 DAI (Full Repayment)
[SUCCESS] Rescued: 0.862 -> 999.0
[SUCCESS] Protection routine completed for loan 'loan_Gv4'!
```

### 3. State Post-Rescue
- **Bot Balance**: `10.0091 ETH` (+0.0047 ETH net gain after gas) ✅
- **CDP State**: 0 Debt (Vault fully cleared from Maker) ✅

---

## Key Findings
1. **Automated Payouts**: The `GhostBuffer.protect()` routine successfully triggers `IProtocolTreasury.payoutBounty()`.
2. **Dynamic Strategy**: Both `CollateralInjection` and `RepayDebt` models function correctly under `DynamicBand` strategies.
3. **Rounding & Dust**: For `RepayDebt` models on MakerDAO, a buffer slightly larger than the debt is recommended to ensure full repayment and avoid `Vat/dust` reverts on 1-wei discrepancies.
