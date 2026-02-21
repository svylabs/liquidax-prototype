# Simulation Log: Instant Mode v2 (Re-verified)

This log documents the end-to-end verification of the **Instant Mode** protection system, featuring advanced survival-based pricing and a bidirectional rebalancing bot. Executed on `localnet` using scenario `rever-final-v7.json`.

## 1. Environment & Actor Setup

### Command: Create Scenario
```bash
echo '{"name": "Instant Flow Re-verified Final", "actors": [], "system": {}, "parameters": {}}' > scenarios/rever-final-v7.json
```

### Command: Create Actors
```bash
npx hardhat actor create --name alice --role borrower --funding 60 --scenario scenarios/rever-final-v7.json --network localnet
npx hardhat actor create --name bob --role underwriter --funding 60 --scenario scenarios/rever-final-v7.json --network localnet
npx hardhat actor create --name dave --role underwriter --funding 60 --scenario scenarios/rever-final-v7.json --network localnet
```

**Output:**
```text
[INFO] Creating actor alice with role borrower in scenario scenarios/rever-final-v7.json...
[INFO] Funding alice at 0x040696393D5dCE513912B24EE9d0104d3a6dDFB1 with 60 ETH...
[SUCCESS] Actor alice created and funded!

[INFO] Creating actor bob with role underwriter in scenario scenarios/rever-final-v7.json...
[INFO] Funding bob at 0x9259E1Bc2bf4740BbF96D6B7c3654fb0F3A66a01 with 60 ETH...
[SUCCESS] Actor bob created and funded!

[INFO] Creating actor dave with role underwriter in scenario scenarios/rever-final-v7.json...
[INFO] Funding dave at 0x9b7f78f192a4c5E7D0D521851278aF4766C21320 with 60 ETH...
[SUCCESS] Actor dave created and funded!
```

### Command: Set Initial Price
```bash
npx hardhat oracle update --price 2500 --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $749.99...
[INFO] Updating price to: 2500.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## 2. Vault and Pool Initialization

### Command: Alice opens vault (25 ETH / 12,000 DAI)
```bash
npx hardhat loan open --actor alice --eth 25 --dai 12000 --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Using wallet: 0x040696393D5dCE513912B24EE9d0104d3a6dDFB1 (alice)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x2D569Cb37EA81E40150fEdd803d13ae6cBC04F29
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Depositing 25 ETH and borrowing 12000 DAI...
[INFO] Captured CDP ID: 32017
[SUCCESS] New DAI Balance: 12000.0 DAI
```

### Command: Bob and Dave open vaults for staking DAI
```bash
npx hardhat loan open --actor bob --eth 20 --dai 8000 --scenario scenarios/rever-final-v7.json --network localnet
npx hardhat loan open --actor dave --eth 20 --dai 8000 --scenario scenarios/rever-final-v7.json --network localnet
```

### Command: Deploy Pool
```bash
npx hardhat pool deploy --actor bob --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Deploying InstantUnderwriterPool with manager bob...
[SUCCESS] InstantUnderwriterPool deployed at: 0xEfA83048eFee7272D5b0c7F28Eb69a6eB039Dc2e
```

### Command: Stake DAI (12,000 Total Pool Liquidity)
```bash
npx hardhat pool stake --amount 6000 --actor bob --scenario scenarios/rever-final-v7.json --network localnet
npx hardhat pool stake --amount 6000 --actor dave --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] bob staking 6000 DAI in pool...
[SUCCESS] Successfully staked 6000 DAI in pool
[INFO] dave staking 6000 DAI in pool...
[SUCCESS] Successfully staked 6000 DAI in pool
```

## 3. Protection Activation and Purchase

### Command: Deploy and Lock Alice's Vault
```bash
npx hardhat peglock deploy --borrower alice --actor bob --model Instant --scenario scenarios/rever-final-v7.json --network localnet
npx hardhat loan peglock --actor alice --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Deploying MakerProtectionContract for borrower alice (CDP: 32017)...
[SUCCESS] MakerProtectionContract deployed at: 0xe6E845eeE4bEcfC6e1fB52703b92006FE9aA0ba7 by bot bob
[INFO] Transferring Vault 32017 to ProtectionContract 0xe6E845eeE4bEcfC6e1fB52703b92006FE9aA0ba7...
[SUCCESS] Vault 32017 protected! Ownership transferred to 0xe6E845eeE4bEcfC6e1fB52703b92006FE9aA0ba7
```

### Command: Purchase Protection (3 drops survival)
```bash
npx hardhat borrower buy --actor alice --duration 30 --drops 3 --pool Instant --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Calculating survival buffer for 3 drops...
[INFO] Required Buffer: 1498.150735596285033285 units of asset
[INFO] Estimated Premium: 0.017388140613899487 ETH
[INFO] Buying protection from Pool 0xEfA83048eFee7272D5b0c7F28Eb69a6eB039Dc2e...
[SUCCESS] Protection funded for 0xe6E845eeE4bEcfC6e1fB52703b92006FE9aA0ba7!
```

## 4. Market Crash and Automated Rescue

### Command: Crash Price to $750
```bash
npx hardhat oracle update --price 750 --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Current Oracle Price: $2499.99...
[INFO] Updating price to: 750.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

### Command: Execute Rescue
```bash
npx hardhat peglock execute --borrower alice --actor bob --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] Bot bob triggers protection for alice...
[INFO] Initializing wallet for bob...
[INFO] Wallet for bob is 0x9259E1Bc2bf4740BbF96D6B7c3654fb0F3A66a01
[INFO] Attaching protection at 0xe6E845eeE4bEcfC6e1fB52703b92006FE9aA0ba7...
[INFO] Buffer status: 0.0 / 1498.150735596285033285 DAI used
[INFO] Calling protect()...
[INFO] >>> INJECTED: 1224.13804817457638383 DAI into Vault
[SUCCESS] Rescued: 1.077586196377506063 -> 1.199999999999999999
[INFO] Amount injected: 1224.13804817457638383 DAI
[SUCCESS] Protection routine completed for alice!
```

## 5. Post-Rescue Introspection

### Command: Introspect
```bash
npx hardhat loan introspect --borrower alice --scenario scenarios/rever-final-v7.json --network localnet
```
**Output:**
```text
[INFO] --- Loan Introspect: alice (CDP: 32017) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Peglock: 0xe6E845eeE4bEcfC6e1fB52703b92006FE9aA0ba7
[INFO] Buffer: 274.01 DAI
[INFO] Collateral: 25.0000 ETH
[INFO] Debt (approx): 10775.86 DAI
[INFO] --------------------------------
[INFO] Price (ETH/DAI): $750.00
[INFO] Health Factor: 1.2000
[INFO] Liquidation Price: ~$625.00
```
