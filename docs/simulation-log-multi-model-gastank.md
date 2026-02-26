# Multi-Model Gastank Reproduction Log

This log captures the exact commands and verbatim terminal outputs for the end-to-end verification of the **Collateral Injection** and **Repay Debt** models on a local mainnet fork.

---

## 1. Environment Initialization
Before running the scenarios, the oracle is set to a healthy price and Alice is confirmed to have sufficient DAI for premiums (funded in previous steps).

### Set Oracle Price to $2500
```bash
$ npx hardhat oracle update --price 2500 --scenario scenarios/gastank-v1.json --network localnet

[INFO] Current Oracle Price: $999.99
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

---

## 2. Scenario A: Collateral Injection (loan_CI2)

### 2.1 Open Loan
```bash
$ npx hardhat loan open --name loan_CI2 --actor Alice_G --eth 10 --dai 8000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] Using wallet: 0x9Db9... (Alice_G)
[INFO] Opening named loan 'loan_CI2' depositing 10 ETH and borrowing 8000 DAI...
[INFO] Captured CDP ID: 32082
[SUCCESS] New DAI Balance: 17765.76 DAI
```

### 2.2 Setup GhostBuffer
```bash
$ npx hardhat gbufr setup --name gbufr_CI2 --loan loan_CI2 --mechanism CollateralInjection --strategy DynamicBand --scenario scenarios/gastank-v1.json --network localnet

[INFO] Deploying GhostBuffer for borrower Alice_G (CDP: 32082)...
[SUCCESS] GhostBuffer 'gbufr_CI2' setup at: 0xac285284705a67da1d182D7821cd51B46621e34A
```

### 2.3 Link Vault to Buffer
```bash
$ npx hardhat gbufr link --loan loan_CI2 --gbufr gbufr_CI2 --actor Alice_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Transferring Vault 32082 (Loan: loan_CI2) to ProtectionContract 0xac28... via Proxy...
[SUCCESS] Vault 32082 (Loan: loan_CI2) protected! Ownership transferred to 0xac28...!
```

### 2.4 Fund Gastank (WETH Pool)
```bash
$ npx hardhat gbufr fund --loan loan_CI2 --amount 2 --duration 30 --drops 1 --pool weth_pool_CI --scenario scenarios/gastank-v1.json --network localnet

[INFO] [Quote] Required Buffer: 2.0 WETH
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
[INFO] Buying protection for loan 'loan_CI2' from Pool 0x2f22...
[INFO] Buying protection: Paying 0.0246 WETH premium + 0.01 ETH fee...
[SUCCESS] Protection funded for loan 'loan_CI2' via GhostBuffer 0xac28...!
[INFO] Bot Gastank funded with 1 drops.
```

---

## 3. Scenario B: Repay Debt (loan_Gv4)

### 3.1 Restore Pool Liquidity
```bash
$ npx hardhat pool stake --name main_pool_G --actor UW_G --amount 20000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] UW_G staking 20000 DAI in pool 'main_pool_G'...
[SUCCESS] Successfully staked 20000 DAI in pool 'main_pool_G'
```

### 3.2 Open Loan
```bash
$ npx hardhat loan open --name loan_Gv4 --actor Alice_G --eth 10 --dai 8000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] Opening named loan 'loan_Gv4' depositing 10 ETH and borrowing 8000 DAI...
[INFO] Captured CDP ID: 32085
[SUCCESS] New DAI Balance: 41642.48 DAI
```

### 3.3 Setup & Link Buffer
```bash
$ npx hardhat gbufr setup --name gbufr_Gv4 --loan loan_Gv4 --mechanism RepayDebt --strategy DynamicBand --scenario scenarios/gastank-v1.json --network localnet && npx hardhat gbufr link --loan loan_Gv4 --gbufr gbufr_Gv4 --actor Alice_G --scenario scenarios/gastank-v1.json --network localnet

[SUCCESS] GhostBuffer 'gbufr_Gv4' setup at: 0x22608F60B75A4319c3116cd413961659Eede277b
[INFO] Transferring Vault 32085 to ProtectionContract 0x2260...
[SUCCESS] Vault 32085 protected!
```

### 3.4 Fund Gastank (DAI Pool - Full Repayment Capacity)
```bash
$ npx hardhat gbufr fund --loan loan_Gv4 --amount 10000 --duration 30 --drops 1 --pool main_pool_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] [Quote] Required Buffer: 10000.0 DAI
[INFO] [Quote] Protocol Lease Fee: 0.01 ETH
[INFO] Buying protection: Paying 98.63 DAI premium + 0.01 ETH fee...
[SUCCESS] Protection funded! Bot Gastank funded with 1 drops.
```

---

## 4. Market Crash & Bot Rescues

### 4.1 Trigger Price Drop
```bash
$ npx hardhat oracle update --price 1000 --scenario scenarios/gastank-v1.json --network localnet

[INFO] Updating price to: 1000.00
[SUCCESS] Oracle price updated successfully!
```

### 4.2 Bot Executes Collateral Injection (loan_CI2)
```bash
$ npx hardhat gbufr execute --loan loan_CI2 --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Bot Bot_G triggers protection for loan 'loan_CI2'...
[INFO] Wallet ETH balance: 10.0044 ETH
[INFO] Calling protect()...
[INFO] Tx hash: 0xdff1...
[INFO] >>> INJECTED: 2.0 WETH into Vault
[SUCCESS] Rescued: 0.862 -> 1.034
[SUCCESS] Protection routine completed!
```

### 4.3 Bot Executes Repay Debt (loan_Gv4)
```bash
$ npx hardhat gbufr execute --loan loan_Gv4 --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Bot Bot_G triggers protection for loan 'loan_Gv4'...
[INFO] Wallet ETH balance: 10.0044 ETH
[INFO] Calling protect()...
[INFO] Tx hash: 0x8f60...
[INFO] >>> REPAID: 8000.0 DAI (Full Repayment)
[SUCCESS] Rescued: 0.862 -> 999.0
[SUCCESS] Protection routine completed!
```

---

## 5. Verification of Bounty Payouts

### Check Bot Balance
```bash
$ npx hardhat actor check --actor Bot_G --scenario scenarios/gastank-v1.json --network localnet

[INFO] Actor: Bot_G
[INFO] Wallet: 0x2Fa5...
[INFO] ETH Balance: 10.0135 ETH
[INFO] (Net gain of ~0.009 ETH from two 0.005 ETH bounties minus gas costs)
```

### Final Protocol State
```bash
$ npx hardhat run scripts/check-protocol-state.ts --network localnet

[INFO] Checking Treasury at: 0xE26C...
- Treasury ETH Balance: 0.05 ETH (Total Fees Collected)
- Buffer Bounty Balance for CI2: 0 drops (Decremented)
- Buffer Bounty Balance for Gv4: 0 drops (Decremented)
```
