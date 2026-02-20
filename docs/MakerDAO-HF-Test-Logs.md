# Simulation Test Logs - MakerDAO Debt Repayment (Health Factor)

This document contains the verification logs for the MakerDAO debt repayment mechanism, specifically using Health Factor (HF) logic.

## Logic Overview
- **Trigger**: HF < 1.1
- **Target**: HF ≈ 1.2
- **Asset**: DAI

## Captured Logs

```text
  ProtectionContract Simulation (Debt Repayment)
Current ETH Price: 1965.5
Collateral Deposited: 20.0 ETH
Borrowing (200% CR): 19650.0 DAI
Initial HF: 1.3796

--- Simulating 35% crash ---
HF after crash: 0.8967
Triggering protection...
HF after protection: 1.1999
Art after protection: 11153126862851244094239
GhostBuffer DAI Used: 4965.229885057471587325 DAI
    ✔ simulates price crashes and verifies DAI debt repayment (4689ms)

  1 passing (7s)
```

## Verification Summary
The test successfully demonstrated that when the vault's Health Factor dropped into the danger zone (0.8967), the `ProtectionContract` correctly identified the shortfall and used DAI from the `GhostBuffer` to repay enough debt to restore the Health Factor to the target of **1.1999**.
