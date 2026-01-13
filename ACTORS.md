# Actor CLI Documentation

The Actor CLI allows you to perform various actions as different actors in the Liquidax ecosystem using Hardhat tasks.

## Scenarios

Scenarios allow you to persist actor states (like CDP IDs and balances) and manage multiple actors in a single JSON file. They also automatically record a **sequence** of all actions performed. All scenario files are stored in the `scenarios/` directory.

### Initializing a Scenario

Use `scenario:init` to create a new scenario file:

```bash
npx hardhat scenario:init --name alpha
```
*Creates `scenarios/scenario-alpha.json`.*

---

## System Actor
 
The `system` actor handles administrative tasks like creating and funding new actor wallets within a scenario.
 
### Actions
 
#### `create-actor`
Generates a new wallet, funds it with ETH from the main account, and adds it to the scenario.
- **Args**:
    - `name`: (Required) Name for the new actor.
    - `role`: (Optional) Role for the actor (e.g., `borrower`, `bot`).
    - `funding`: (Optional) Amount of ETH to send to the new wallet (default: `1.0`).
    - `scenario`: (Required) Path to scenario JSON.
 
**Example**:
```bash
npm run actor -- system create-actor name alice scenario scenario-alpha.json funding 10
```

---

## Running Actor Actions

You can run actor actions using `npm run actor`:

```bash
npm run actor -- [actor] [action] [args...]
```

### Parameters

- `actor`: The name of the actor (e.g., `borrower`, `system`, `sentinel-bot`).
- `action`: The specific action to perform.
- `args`: Key-value pairs. 
    - `actor <name>`: Specify which actor from the scenario to use.
    - `scenario <path>`: Required for persisting state.

---

## Borrower Actor

Handles vault creation and debt management.

### Actions

#### `open-vault`
Opens a new Maker Vault and draws DAI. Persists state if scenario is provided.
- **Args**:
    - `eth`: Amount of ETH to deposit (default: `1.0`)
    - `dai`: Amount of DAI to draw (default: `100`)
    - `actor`: (Optional) Actor name in scenario.
    - `scenario`: (Optional) Path to scenario JSON.

**Example**:
```bash
npm run actor -- borrower open-vault actor alice scenario scenario-alpha.json eth 5.0 dai 2000
```

#### `check-balance`
Checks the ETH and DAI balance of the configured wallet.
- **Args**:
    - `actor`: (Optional) Actor name in scenario.
    - `scenario`: (Optional) Path to scenario JSON.

**Example**:
```bash
npm run actor -- borrower check-balance actor alice scenario scenario-alpha.json
```

#### `protect-vault`
Transfers ownership of a Maker Vault to a `ProtectionContract`.
- **Args**:
    - `actor`: (Required) Borrower name in scenario.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- borrower protect-vault actor alice scenario scenario-alpha.json
```

#### `deposit-eth`
Deposits ETH into the ghost buffer of the actor's `ProtectionContract`.
- **Args**:
    - `actor`: (Required) Borrower name in scenario.
    - `amount`: (Required) Amount of ETH to deposit.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- borrower deposit-eth actor alice amount 50 scenario scenario-alpha.json
```

---

## Bot Actor

Monitors vaults and triggers protection mechanisms. (Status: *In Progress*)

### Actions

#### `deploy-protection`
Deploys a `ProtectionContract` for a specific borrower.
- **Args**:
    - `borrower`: (Required) Borrower name in scenario.
    - `ratio`: (Optional) Target collateral ratio (default: `200`).
    - `actor`: (Optional) Bot name in scenario to use for deployment. Defaults to default wallet.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- bot deploy-protection actor sentinel borrower alice ratio 250 scenario scenario-alpha.json
```

#### `check-cr`
Checks the current collateral ratio of a borrower's protected vault.
- **Args**:
    - `borrower`: (Required) Borrower name in scenario.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- bot check-cr borrower alice scenario scenario-alpha.json
```

#### `topup`
Triggers the `protect()` function on a borrower's `ProtectionContract` to top up collateral.
- **Args**:
    - `actor`: (Optional) Bot name in scenario to use for transaction.
    - `borrower`: (Required) Borrower name in scenario.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- bot topup actor sentinel borrower alice scenario scenario-alpha.json
```

#### `compute-topup`
Calculates exactly how much ETH is needed to bring a vault back to its target CR, or how much ETH can be safely freed if it's over-collateralized.
- **Args**:
    - `borrower`: (Required) Borrower name in scenario.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- bot compute-topup borrower alice scenario scenario-alpha.json
```

---

## Oracle Actor

Manipulates base protocol prices for simulation purposes.

### Actions

#### `update-price`
Updates the ETH price in the Maker protocol.
- **Args**:
    - `price`: (Optional) Absolute price in USD.
    - `drop`: (Optional) Percentage to drop the current price (e.g., `10`).
    - `increase`: (Optional) Percentage to increase the current price.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
# Drop price by 10%
npm run actor -- oracle update-price drop 10 scenario scenario-alpha.json
```

---

## Third-party Underwriter Actor

Provides liquidity for protection mechanisms.

### Actions

#### `deposit-eth`
Deposits ETH into a borrower's ghost buffer.
- **Args**:
    - `actor`: (Optional) Underwriter name in scenario.
    - `borrower`: (Required) Borrower name in scenario.
    - `amount`: (Required) Amount of ETH to deposit.
    - `scenario`: (Required) Path to scenario JSON.

**Example**:
```bash
npm run actor -- underwriter deposit-eth actor lps borrower alice amount 100 scenario scenario-alpha.json
```

---

---

## Full Simulation Flow Walkthrough

Follow these steps to run a complete end-to-end simulation of the Liquidax protection lifecycle.

### 1. Initialize the Scenario
```bash
npx hardhat scenario:init --name liquidax-demo
```

### 2. Create the Actors
Set up a bot, a borrower, and an underwriter.
```bash
# Create the Sentinel Bot
npm run actor -- system create-actor name sentinel role bot scenario scenario-liquidax-demo.json funding 10

# Create the Borrower (Alice)
npm run actor -- system create-actor name alice role borrower scenario scenario-liquidax-demo.json funding 100

# Create the Underwriter (LP)
npm run actor -- system create-actor name lp role underwriter scenario scenario-liquidax-demo.json funding 100
```

### 3. Open a Protected Vault
Alice opens a vault and transfers it to a protection contract.
```bash
# Alice opens a vault (20 ETH collateral, 10,000 DAI debt)
npm run actor -- borrower open-vault actor alice scenario scenario-liquidax-demo.json eth 20 dai 10000

# Sentinel bot deploys protection with 250% target CR
npm run actor -- bot deploy-protection actor sentinel borrower alice ratio 250 scenario scenario-liquidax-demo.json

# Alice transfers vault ownership to the ProtectionContract
npm run actor -- borrower protect-vault actor alice scenario scenario-liquidax-demo.json
```

### 4. Fund the Ghost Buffer
The underwriter provides ETH to the protection contract's buffer.
```bash
npm run actor -- underwriter deposit-eth actor lp borrower alice amount 50 scenario scenario-liquidax-demo.json
```

### 5. Monitor and Simulate Market Crash
Check CR, drop the price, and observe the sub-threshold state.
```bash
# Check current health (should be ~600% CR if ETH is $3k)
npm run actor -- bot check-cr borrower alice scenario scenario-liquidax-demo.json

# Simulate a 50% market krash
npm run actor -- oracle update-price drop 50 scenario scenario-liquidax-demo.json

# Check CR again (should be below the 250% target)
npm run actor -- bot check-cr borrower alice scenario scenario-liquidax-demo.json

# Compute exact ETH needed and potential freed ETH
npm run actor -- bot compute-topup borrower alice scenario scenario-liquidax-demo.json
```

### 6. Execute Protection (Top-up)
The bot triggers the top-up using the ghost buffer funds.
```bash
npm run actor -- bot topup actor sentinel borrower alice scenario scenario-liquidax-demo.json

# Final health check
npm run actor -- bot check-cr borrower alice scenario scenario-liquidax-demo.json
```

### 7. Review the Timeline
The scenario file maintains a full audit log of all states and transactions.
```bash
cat scenarios/scenario-liquidax-demo.json
```

---

## Extending Actors

To add a new actor or action:
1. Add a new file in `scripts/actors/` (e.g., `liquidator.ts`).
2. Export an `actions` object containing your logic.
3. The `actor` task will automatically discover them.

Example Action Template:
```typescript
export const actions: Record<string, (args: string[]) => Promise<void>> = {
    "my-action": async (args: string[]) => {
        const params = parseArgs(args);
        // your logic here
    }
};
```
