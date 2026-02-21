# Simulation Log: Instant Funding Mode

This document captures the full execution of the **Instant Mode** protection flow, where a borrower purchases liquidity from a pool.

## 1. Setup Actors & Pool
### Commands:
```bash
# Create Underwriters Bob and Dave
npx hardhat actor create --name bob --role underwriter --funding 50 --scenario funding-modes.json --network localnet
npx hardhat actor create --name dave --role underwriter --funding 50 --scenario funding-modes.json --network localnet

# Create Borrower Alice
npx hardhat actor create --name alice --role borrower --funding 30 --scenario funding-modes.json --network localnet

# Deploy InstantUnderwriterPool (Manager: Bob)
npx hardhat pool deploy --actor bob --scenario funding-modes.json --network localnet
```

### Output Snippets:
```text
[SUCCESS] InstantUnderwriterPool deployed at: 0xd1f676c19e881C066f9ac43d465040373eE283Ef
```

## 2. Underwriter Staking
Underwriters deposit DAI into the pool to provide liquidity.

### Commands:
```bash
# bob and dave borrow DAI first (CDPs 32015, 32016)
npx hardhat loan open --actor bob --eth 10 --dai 10000 --scenario funding-modes.json --network localnet
npx hardhat loan open --actor dave --eth 10 --dai 10000 --scenario funding-modes.json --network localnet

# Stake 5000 DAI each
npx hardhat pool stake --actor bob --amount 5000 --scenario funding-modes.json --network localnet
npx hardhat pool stake --actor dave --amount 5000 --scenario funding-modes.json --network localnet
```

### Output Snippets:
```text
[INFO] bob staking 5000 DAI in pool...
[SUCCESS] Successfully staked 5000 DAI in pool
[INFO] dave staking 5000 DAI in pool...
[SUCCESS] Successfully staked 5000 DAI in pool
```

## 3. Borrower Protection Setup
Alice opens her vault and deploys the Peglock infrastructure.

### Commands:
```bash
# Alice opens vault (CDP 32013)
npx hardhat loan open --actor alice --eth 20 --dai 10000 --scenario funding-modes.json --network localnet

# Bob deploys MakerProtectionContract in "Instant" mode
npx hardhat peglock deploy --borrower alice --actor bob --model Instant --scenario funding-modes.json --network localnet

# Alice transfers vault ownership to protection contract
npx hardhat loan peglock --actor alice --scenario funding-modes.json --network localnet
```

### Output Snippets:
```text
[SUCCESS] MakerProtectionContract deployed at: 0x994865746E2fBbC7be0F4dcb95237A5A0f3ad8Ef
[SUCCESS] Vault 32013 protected! Ownership transferred to 0x994865746E2fBbC7be0F4dcb95237A5A0f3ad8Ef
```

## 4. Instant Purchase & Activation
Alice requests 1000 DAI liquidity from the pool.

### Commands:
```bash
npx hardhat pool buy --actor alice --collateral 1000 --duration 604800 --scenario funding-modes.json --network localnet
```

### Output Snippets:
```text
[INFO] Price for 1000 DAI buffer over 604800s is 0.01 ETH
[INFO] alice purchasing protection from pool...
[SUCCESS] Protection purchased and GhostBuffer funded!
```

## 5. Verification
Checking vault status with introspection.

### Command:
```bash
npx hardhat loan introspect --borrower alice --scenario funding-modes.json --network localnet
```

### Output:
```text
[INFO] --- Loan Introspect: alice (CDP: 32013) ---
[INFO] Status: 🛡️ PROTECTED
[INFO] Peglock: 0x994865746E2fBbC7be0F4dcb95237A5A0f3ad8Ef
[INFO] Buffer: 1000.00 DAI
[INFO] Collateral: 20.0000 ETH
[INFO] Debt (approx): 10000.01 DAI
[INFO] Health Factor: 3.4483
```
> [!NOTE]
> In **Instant** mode, the protection activates immediately upon funding, even if it hasn't reached a "minimum buffer" threshold (if one was set), because the liquidity is guaranteed by the pool.
