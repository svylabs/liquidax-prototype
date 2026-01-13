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

### Creating and Funding Actors

Use the `system` actor to create new wallets, fund them, and add them to your scenario:

```bash
npm run actor -- system create-actor name alice scenario scenario-alpha.json funding 10
```
*Generates a new wallet, sends 10 ETH from the main account, and adds Alice to `scenario-alpha.json`.*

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

---

## Sentinel Bot Actor

Monitors vaults and triggers protection mechanisms. (Status: *Stub*)

---

## Third-party Underwriter Actor

Provides liquidity for protection mechanisms. (Status: *Stub*)

---

## Sentinel Bot Actor

Monitors vaults and triggers protection mechanisms. (Status: *Stub*)

### Actions
- *TBD*

---

## Third-party Underwriter Actor

Provides liquidity for protection mechanisms. (Status: *Stub*)

### Actions
- *TBD*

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
