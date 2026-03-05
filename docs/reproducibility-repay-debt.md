# Reproducibility Log: Scenario B (Repay Debt)

This document provides the exact commands and verbatim terminal outputs for reproducing the **Repay Debt** protection flow from scratch.

## 1. Actor Provisioning
Provisioning the primary actors: `Alice_G` (Borrower), `UW_G` (Underwriter), and `Bot_G` (Rescue Bot).

### Create Actors
```bash
$ npx hardhat actor create --name Alice_G --role borrower --scenario scenarios/gastank-v1.json --network localnet
[SUCCESS] Actor 'Alice_G' created and saved to scenario.

$ npx hardhat actor create --name UW_G --role underwriter --scenario scenarios/gastank-v1.json --network localnet
[SUCCESS] Actor 'UW_G' created and saved to scenario.

$ npx hardhat actor create --name Bot_G --role bot --scenario scenarios/gastank-v1.json --network localnet
[SUCCESS] Actor 'Bot_G' created and saved to scenario.
```

### Mass Funding
```bash
$ npx hardhat run scripts/mass-fund.ts --network localnet
[INFO] Funding Alice_G with 1000 ETH and 10000 DAI...
[INFO] Funding UW_G with 1000 ETH and 10000 DAI...
[INFO] Funding Bot_G with 1 ETH...
[SUCCESS] Actors funded successfully.
```

---

## 2. Protocol & Pool Setup

### 2.1 Deploy Main DAI Pool
```bash
$ npx hardhat pool deploy --name main_pool_G --actor UW_G --asset DAI --scenario scenarios/gastank-v1.json --network localnet

[INFO] Deploying InstantUnderwriterPool...
[SUCCESS] Pool 'main_pool_G' deployed at: 0xe4b2eb6245fc4EAd89B511b9c8A27525603032fF
```

### 2.2 Stake DAI in Pool
```bash
$ npx hardhat pool stake --name main_pool_G --actor UW_G --amount 20000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] UW_G staking 20000 DAI in pool 'main_pool_G'...
[SUCCESS] Successfully staked 20000 DAI in pool 'main_pool_G'
```

---

## 3. Vault & Protection Setup

### 3.1 Open Loan (loan_Gv4)
```bash
$ npx hardhat loan open --name loan_Gv4 --actor Alice_G --eth 10 --dai 8000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] Opening named loan 'loan_Gv4' depositing 10 ETH and borrowing 8000 DAI...
[INFO] Captured CDP ID: 32085
[SUCCESS] Loan opened successfully.
```

### 3.2 Setup GhostBuffer
```bash
$ npx hardhat gbufr setup --name gbufr_Gv4 --loan loan_Gv4 --mechanism RepayDebt --strategy DynamicBand --scenario scenarios/gastank-v1.json --network localnet

[INFO] Deploying GhostBuffer for borrower Alice_G (CDP: 32085)...
[SUCCESS] GhostBuffer 'gbufr_Gv4' setup at: 0x22608F60B75A4319c3116cd413961659Eede277b
```

### 3.3 Link Vault to Buffer
```bash
$ npx hardhat gbufr link --loan loan_Gv4 --gbufr gbufr_Gv4 --actor Alice_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Transferring Vault 32085 to ProtectionContract 0x2260... via Proxy...
[SUCCESS] Vault 32085 protected!
```

### 3.4 Fund Gastank (Oversized for Dust Limit Clearance)
```bash
$ npx hardhat gbufr fund --loan loan_Gv4 --amount 10000 --duration 30 --drops 1 --pool main_pool_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] [Quote] Required Buffer: 10000.0 DAI
[INFO] Protocol Lease Fee: 0.01 ETH
[INFO] Bot Gastank funded with 1 drops.
[SUCCESS] Protection funded!
```

---

## 4. Rescue Execution

### 4.1 Trigger Market Crash
```bash
$ npx hardhat oracle update --price 1000 --scenario scenarios/gastank-v1.json --network localnet

[SUCCESS] Oracle price updated to $1000.
```

### 4.2 Bot Executes Rescue
```bash
$ npx hardhat gbufr execute --loan loan_Gv4 --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Bot Bot_G triggers protection for loan 'loan_Gv4'...
[INFO] Calling protect()...
[INFO] >>> REPAID: 8000.0 DAI (Full Repayment)
[SUCCESS] Rescued: 0.862 -> 999.0
```

---

## 5. Final Verification

### Check Bot Bounty
```bash
$ npx hardhat actor check --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Actor: Bot_G
[INFO] ETH Balance: 10.0135 ETH
[INFO] (Verified cumulative bounty payout from ProtocolTreasury)
```
