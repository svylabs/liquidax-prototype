# Simulation Log: Full Flow V3

This document captures the live execution of the Liquidax CLI flow on a local anvil fork.

## 1. Actor Creation
```bash
npx hardhat actor create --name alice --role borrower --funding 30 --scenario full-sim-v3.json --network localnet
npx hardhat actor create --name bob --role bot --funding 20 --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Creating actor alice with role borrower in scenario full-sim-v3.json...
[INFO] Funding alice at 0x47753D0B1D052D1c4c8cADad7e3E5af405B11Ec4 with 30 ETH...
[SUCCESS] Actor alice created and funded!

[INFO] Creating actor bob with role bot in scenario full-sim-v3.json...
[INFO] Funding bob at 0x31409f8438FBe77Bb99dDeEA5b03e23661f94440 with 20 ETH...
[SUCCESS] Actor bob created and funded!
```

## 2. Oracle Setup ($2500)
```bash
npx hardhat oracle update --price 2500 --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $3137.98
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## 3. Alice Opens Protected Vault
```bash
npx hardhat loan open --actor alice --eth 20 --dai 10000 --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x47753D0B1D052D1c4c8cADad7e3E5af405B11Ec4 (alice)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x40Cb31C04B6F0044ee6Bf7136dB643E7aBdfC647
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Depositing 20 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32011
[SUCCESS] New DAI Balance: 10000.0 DAI
```

## 4. Deploy & Activate Protection
```bash
npx hardhat peglock deploy --borrower alice --actor bob --ratio 200 --scenario full-sim-v3.json --network localnet
npx hardhat loan peglock --actor alice --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Using bot wallet: bob (0x31409f8438FBe77Bb99dDeEA5b03e23661f94440)
[INFO] Deploying MakerProtectionContract for borrower alice (CDP: 32011)...
[SUCCESS] MakerProtectionContract deployed at: 0x5B6E0EA79d4b9F20b1459b59B3611b97e007b9f3 by bot bob

[INFO] Transferring Vault 32011 to ProtectionContract 0x5B6E0EA79d4b9F20b1459b59B3611b97e007b9f3...
[SUCCESS] Vault 32011 protected! Ownership transferred to 0x5B6E0EA79d4b9F20b1459b59B3611b97e007b9f3
```

## 5. Fund Ghost Buffer
```bash
# Bob borrows 10k DAI (to stay above 7.5k dust limit)
npx hardhat loan open --actor bob --eth 10 --dai 10000 --scenario full-sim-v3.json --network localnet

# Bob deposits 5k DAI into Ghost Buffer
npx hardhat buffer deposit --actor bob --borrower alice --amount 5000 --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x31409f8438FBe77Bb99dDeEA5b03e23661f94440 (bob)
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Depositing 10 ETH and borrowing 10000 DAI...
[INFO] Captured CDP ID: 32012
[SUCCESS] New DAI Balance: 10000.0 DAI

[INFO] bob depositing 5000 units of asset to Ghost Buffer for alice (Peglock: 0x5B6E0EA79d4b9F20b1459b59B3611b97e007b9f3)...
[INFO] Approving 5000 units of asset...
[SUCCESS] Successfully deposited 5000 units of asset to Ghost Buffer for alice
```

## 6. Simulate Flash Crash ($750)
```bash
npx hardhat oracle update --price 750 --scenario full-sim-v3.json --network localnet
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $1500.00
[INFO] Updating price to: 750.00 (Manual)
[SUCCESS] Oracle price updated successfully!

[INFO] --- Loan Introspect: alice (CDP: 32011) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Health Factor: 1.0345
[INFO] Liquidation Price: ~$725.00
```

## 7. Rescue Logic Execution
```bash
npx hardhat peglock execute --actor bob --borrower alice --scenario full-sim-v3.json --network localnet
npx hardhat loan introspect --borrower alice --scenario full-sim-v3.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for alice...
[INFO] Calling protect()...
[SUCCESS] Top-up transaction successful for alice!

[INFO] --- Loan Introspect: alice (CDP: 32011) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Buffer: 3620.68 DAI (Used ~1379 DAI)
[INFO] Debt: 8620.69 DAI (Reduced from 10,000)
[INFO] Price: $750.00
[INFO] Health Factor: 1.2000
[INFO] Liquidation Price: ~$625.00
```
