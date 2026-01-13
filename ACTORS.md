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

## Full Protection Flow Walkthrough

Follow these steps to test the entire vault protection lifecycle in a single scenario.

### 1. Initialize the Scenario
```bash
npx hardhat scenario:init --name security-test
```

### 2. Create the Actors
Create a bot and a borrower.
```bash
# Create the Sentinel Bot
npm run actor -- system create-actor name sentinel role bot scenario scenario-security-test.json funding 10

# Create the Borrower (Alice)
npm run actor -- system create-actor name alice role borrower scenario scenario-security-test.json funding 20
```

### 3. Open a Vault
Alice opens a vault with collateral.
```bash
npm run actor -- borrower open-vault actor alice scenario scenario-security-test.json eth 10 dai 10000
```

### 4. Deploy Protection
The sentinel bot deploys a protection contract for Alice's new vault.
```bash
npm run actor -- bot deploy-protection actor sentinel borrower alice ratio 250 scenario scenario-security-test.json
```

### 5. Protect the Vault
Alice transfers ownership of her vault to the `ProtectionContract`.
```bash
npm run actor -- borrower protect-vault actor alice scenario scenario-security-test.json
```

### 6. Verify Results
Check the scenario file to see the updated state and action sequence:
```bash
cat scenarios/scenario-security-test.json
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
