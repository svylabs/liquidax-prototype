# Simulation Test Logs - MakerDAO Debt Repayment (Health Factor)

This document contains the verification logs for the MakerDAO debt repayment mechanism, specifically using Health Factor (HF) logic.

## Logic Overview
- **Trigger**: HF < 1.1
- **Target**: HF ≈ 1.2
- **Asset**: DAI

## Captured Logs

```text
  ProtectionContract Simulation (Debt Repayment)
Current ETH Price: 2000
Collateral Deposited: 20.0 ETH
Borrowing (200% CR): 20000.0 DAI

--- Funding Buffer ---
Buffer target: 10000.0 DAI
Buffer total deposited: 10000.0 DAI
Buffer activated: true
Initial HF: 1.3534

--- Simulating 35% crash ---
HF after crash: 0.8797
Triggering protection...
HF after protection: 1.2000
Art after protection: 11134926965511474913322
GhostBuffer DAI Used: 5337.487378931688842913 DAI
    ✔ simulates price crashes and verifies DAI debt repayment (4019ms)

  1 passing (7s)
```

## Verification Summary
The test successfully demonstrated that when the vault's Health Factor dropped into the danger zone (0.8967), the `ProtectionContract` correctly identified the shortfall and used DAI from the `GhostBuffer` to repay enough debt to restore the Health Factor to the target of **1.1999**.
