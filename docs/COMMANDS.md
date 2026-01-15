# Liquidax CLI Reference

This document provides a comprehensive list of all commands available in the Liquidax Entity-Action CLI. Commands are grouped by their domain **Scope**.

---

## 🧑‍💻 actor (Identity Management)
Manage Liquidax identities, wallets, and balances.

| Command | Parameter | Description |
| :--- | :--- | :--- |
| `actor create` | `--name`, `--role`, `--funding`, `--scenario` | Create a new wallet and record it in the scenario. |
| `actor check` | `--actor`, `--scenario` | Check the ETH and DAI balance of a specific actor. |

**Example:**
```bash
npx hardhat actor create --name alice --role borrower --funding 10 --scenario my-sim.json --network localnet
```

---

## 🏦 loan (Vault Operations)
Manage MakerDAO Vaults (CDPs) and their association with Liquidax.

| Command | Parameter | Description |
| :--- | :--- | :--- |
| `loan open` | `--eth`, `--dai`, `--actor`, `--scenario` | Create a new collateralized debt position (Vault). |
| `loan introspect` | `--borrower`, `--scenario` | View detailed health, CR, safety margins, and buffer balance. |
| `loan peglock` | `--actor`, `--scenario` | Activate protection by transferring Vault ownership to the Peglock. |

**Example:**
```bash
npx hardhat loan introspect --borrower alice --scenario my-sim.json --network localnet
```

---

## 🛡️ peglock (Sentinel Infrastructure)
Manage the protection contracts and automated rescue logic.

| Command | Parameter | Description |
| :--- | :--- | :--- |
| `peglock deploy` | `--borrower`, `--ratio`, `--actor`, `--scenario` | Deploy a ProtectionContract (Peglock) for a specific vault. |
| `peglock compute` | `--borrower`, `--scenario` | Calculate exactly how much ETH is needed to restore a vault. |
| `peglock execute` | `--borrower`, `--actor`, `--scenario` | Trigger the rescue (top-up) from the Ghost Buffer. |

**Example:**
| `peglock compute --borrower alice --scenario my-sim.json --network localnet` |

---

## 💰 buffer (Liquidity Management)
Manage the funds used to protect and rescue vaults.

| Command | Parameter | Description |
| :--- | :--- | :--- |
| `buffer deposit` | `--actor`, `--borrower`, `--amount`, `--scenario` | Deposit ETH into a specific vault's Ghost Buffer. |

**Example:**
```bash
npx hardhat buffer deposit --actor bob --borrower alice --amount 5 --scenario my-sim.json --network localnet
```

---

## 🔮 oracle (Market Simulation)
Manipulate the on-chain price for simulation purposes.

| Command | Parameter | Description |
| :--- | :--- | :--- |
| `oracle update` | `--price`, `--drop`, `--increase`, `--scenario` | Set absolute price or apply percentage shifts. |

**Example:**
```bash
npx hardhat oracle update --drop 50 --scenario my-sim.json --network localnet
```
