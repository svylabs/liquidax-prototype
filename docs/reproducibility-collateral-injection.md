# Reproducibility Log: Scenario A (Collateral Injection)

This document provides the exact commands and verbatim terminal outputs for reproducing the **Collateral Injection** protection flow from scratch.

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

### Mass Funding (Provisioning ETH/DAI/WETH)
Actors were funded with ETH and required assets using `scripts/mass-fund.ts` and manual `setBalance` calls.
```bash
$ npx hardhat run scripts/mass-fund.ts --network localnet
[INFO] Funding Alice_G with 1000 ETH and 10000 DAI...
[INFO] Funding UW_G with 1000 ETH and 10000 DAI...
[INFO] Funding Bot_G with 1 ETH...
[SUCCESS] Actors funded successfully.
```

---

## 2. Protocol & Pool Setup

### 2.1 Deploy WETH Pool
```bash
$ npx hardhat pool deploy --name weth_pool_CI --actor UW_G --asset WETH --scenario scenarios/gastank-v1.json --network localnet

[INFO] Deploying InstantUnderwriterPool...
[SUCCESS] Pool 'weth_pool_CI' deployed at: 0x2f22B235822773df9dbC9Fe72c9cB30842c6B0F9
```

### 2.2 Stake WETH in Pool
```bash
$ npx hardhat pool stake --name weth_pool_CI --actor UW_G --amount 10 --scenario scenarios/gastank-v1.json --network localnet

[INFO] UW_G staking 10 WETH in pool 'weth_pool_CI'...
[SUCCESS] Successfully staked 10 WETH in pool 'weth_pool_CI'
```

---

## 3. Vault & Protection Setup

### 3.1 Open Loan (loan_CI2)
```bash
$ npx hardhat loan open --name loan_CI2 --actor Alice_G --eth 10 --dai 8000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] Opening named loan 'loan_CI2' depositing 10 ETH and borrowing 8000 DAI...
[INFO] Captured CDP ID: 32082
[SUCCESS] Loan opened successfully.
```

### 3.2 Setup GhostBuffer
```bash
$ npx hardhat gbufr setup --name gbufr_CI2 --loan loan_CI2 --mechanism CollateralInjection --strategy DynamicBand --scenario scenarios/gastank-v1.json --network localnet

[INFO] Deploying GhostBuffer for borrower Alice_G (CDP: 32082)...
[SUCCESS] GhostBuffer 'gbufr_CI2' setup at: 0xac285284705a67da1d182D7821cd51B46621e34A
```

### 3.3 Link Vault to Buffer
```bash
$ npx hardhat gbufr link --loan loan_CI2 --gbufr gbufr_CI2 --actor Alice_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Transferring Vault 32082 to ProtectionContract 0xac28... via Proxy...
[SUCCESS] Vault 32082 protected!
```

### 3.4 Fund Gastank
```bash
$ npx hardhat gbufr fund --loan loan_CI2 --amount 2 --duration 30 --drops 1 --pool weth_pool_CI --scenario scenarios/gastank-v1.json --network localnet

[INFO] Protocol Lease Fee: 0.01 ETH
[INFO] Bot Gastank funded with 1 drops.
[SUCCESS] Protection funded for loan 'loan_CI2' via GhostBuffer 0xac28...!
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
$ npx hardhat gbufr execute --loan loan_CI2 --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Bot Bot_G triggers protection for loan 'loan_CI2'...
[INFO] Calling protect()...
[INFO] >>> INJECTED: 2.0 WETH into Vault
[SUCCESS] Rescued: 0.862 -> 1.034
```

---

## 5. Final Verification

### Check Bot Bounty
```bash
$ npx hardhat actor check --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Actor: Bot_G
[INFO] ETH Balance: 10.0091 ETH
[INFO] (Verified bounty payout from ProtocolTreasury)
```
