# Simulation Log: Gbufr Protocol (Refactored)

This log documents the end-to-end verification of the **Gbufr** protection system using the new naming scheme. Executed on `localnet` using scenario `simulation-gbufr-v1.json`.

## 1. Environment & Actor Setup

### Command: Create Scenario
```bash
echo '{"name": "Gbufr Flow Verification", "actors": [], "system": {}, "parameters": {}}' > scenarios/simulation-gbufr-v1.json
```

### Command: Create Actors
```bash
npx hardhat actor create --name alice --role borrower --funding 60 --scenario scenarios/simulation-gbufr-v1.json --network localnet
npx hardhat actor create --name bob --role underwriter --funding 60 --scenario scenarios/simulation-gbufr-v1.json --network localnet
npx hardhat actor create --name dave --role underwriter --funding 60 --scenario scenarios/simulation-gbufr-v1.json --network localnet
```

### Command: Set Initial Price
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/simulation-gbufr-v1.json --network localnet
```

## 2. Vault and Pool Initialization

### Command: Alice opens vault (25 ETH / 12,000 DAI)
```bash
npx hardhat loan open --actor alice --eth 25 --dai 12000 --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0xC3FcB4F8de7595D7B5C4534C453A38f13183ab7a (alice)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xbfD28A3e5De918c4E582C42e5E5ff4a667D755eD
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Depositing 25 ETH and borrowing 12000 DAI...
[INFO] Captured CDP ID: 32013
[SUCCESS] New DAI Balance: 12000.0 DAI
```

### Command: Bob and Dave open vaults for staking DAI
```bash
npx hardhat loan open --actor bob --eth 20 --dai 8000 --scenario scenarios/simulation-gbufr-v1.json --network localnet
npx hardhat loan open --actor dave --eth 20 --dai 8000 --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
*(Bob and Dave's outputs follow a similar pattern, ensuring they have DAI for staking)*

### Command: Deploy Pool (Named 'MainPool')
```bash
npx hardhat pool deploy --name MainPool --actor bob --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool 'MainPool' with manager bob...
[SUCCESS] InstantUnderwriterPool 'MainPool' deployed at: 0x2ce4bc774DE67F932267243D46Dc43E8cFf17ecE
```

### Command: Stake DAI (12,000 Total Pool Liquidity)
```bash
npx hardhat pool stake --name MainPool --amount 6000 --actor bob --scenario scenarios/simulation-gbufr-v1.json --network localnet
npx hardhat pool stake --name MainPool --amount 6000 --actor dave --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] bob staking 6000 DAI in pool 'MainPool'...
[SUCCESS] Successfully staked 6000 DAI in pool 'MainPool'
```

## 3. Protection Activation and Purchase

### Command: Secure and Activate Alice's Vault
```bash
npx hardhat gbufr secure --borrower alice --actor bob --model Instant --scenario scenarios/simulation-gbufr-v1.json --network localnet
npx hardhat gbufr activate --actor alice --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] Using bot wallet: bob (0x37DaC15Fd52a8eBfa7A34E7E6e824FFC44EBeeE4)
[INFO] Deploying GhostBuffer for borrower alice (CDP: 32013)...
[SUCCESS] GhostBuffer deployed at: 0x295A826Ad5bC4EB699a3370fdACa1e64baffAF85 by bot bob

[INFO] Transferring Vault 32013 to ProtectionContract 0x295A826Ad5bC4EB699a3370fdACa1e64baffAF85...
[SUCCESS] Vault 32013 protected! Ownership transferred to 0x295A826Ad5bC4EB699a3370fdACa1e64baffAF85
```

### Command: Get Quote for Protection
```bash
npx hardhat gbufr quote --actor alice --duration 30 --drops 3 --pool MainPool --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] [Quote] Using pool 'MainPool' at 0x2ce4bc774DE67F932267243D46Dc43E8cFf17ecE
[INFO] [Quote] Calculating survival buffer for 3 drops...
[INFO] [Quote] Required Buffer: 1498.150735596285033285 DAI
[INFO] [Quote] Estimated Premium: 0.017388140613899487 ETH
```

### Command: Purchase Protection (Fund Buffer)
```bash
npx hardhat gbufr fund --actor alice --duration 30 --drops 3 --pool MainPool --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[SUCCESS] Protection funded for 0x295A826Ad5bC4EB699a3370fdACa1e64baffAF85!
```

## 4. Market Crash and Automated Rescue

### Command: Crash Price to $750
```bash
npx hardhat oracle update --price 750 --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $2499.99
[INFO] Updating price to: 750.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

### Command: Execute Rescue
```bash
npx hardhat gbufr execute --borrower alice --actor bob --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for alice...
[INFO] Buffer status: 0.0 / 1498.15 DAI used
[INFO] Calling protect()...
[INFO] Tx hash: 0x26c2277c...
[INFO] >>> INJECTED: 1224.13 DAI into Vault
[SUCCESS] Rescued: 1.07 -> 1.20
[SUCCESS] Protection routine completed for alice!
```

## 5. Post-Rescue Status

### Command: Status Check (Gbufr and Loan)
```bash
npx hardhat gbufr introspect --borrower alice --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: alice (CDP: 32013) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x295A826Ad5bC4EB699a3370fdACa1e64baffAF85
[INFO] Buffer: 274.01 DAI
[INFO] Collateral: 25.0000 ETH
[INFO] Debt (approx): 10775.86 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $750.00
[INFO] Health Factor: 1.2000
[INFO] Liquidation Price: ~$625.00
### Command: Loan Introspect (Maker Side)
```bash
npx hardhat loan introspect --borrower alice --scenario scenarios/simulation-gbufr-v1.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: alice (CDP: 32013) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] GhostBuffer: 0x295A826Ad5bC4EB699a3370fdACa1e64baffAF85
[INFO] Buffer: 274.01 DAI
[INFO] Collateral: 25.0000 ETH
[INFO] Debt (approx): 10775.86 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $750.00
[INFO] Health Factor: 1.2000
[INFO] Liquidation Price: ~$625.00
```
