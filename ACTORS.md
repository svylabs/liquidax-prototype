# Actor CLI Documentation

The Actor CLI allows you to perform various actions as different actors in the Liquidax ecosystem using Hardhat tasks.

## Usage

You can run actor actions using `npm run actor`:

```bash
npm run actor -- [actor] [action] [args...]
```

Alternatively, use `npx hardhat actor`:

```bash
npx hardhat actor [actor] [action] [args...] --network localnet
```

### Parameters

- `actor`: The name of the actor (e.g., `borrower`, `sentinel-bot`, `thirdparty-underwriter`).
- `action`: The specific action to perform (e.g., `open-vault`, `check-balance`).
- `args...`: Optional arguments for the action in `key value` or `--key value` format.

---

## Borrower Actor

Handles vault creation and debt management.

### Actions

#### `open-vault`
Opens a new Maker Vault and draws DAI.
- **Args**:
    - `eth`: Amount of ETH to deposit (default: `1.0`)
    - `dai`: Amount of DAI to draw (default: `100`)

**Example**:
```bash
npm run actor -- borrower open-vault eth 5.0 dai 2000
```

#### `check-balance`
Checks the ETH and DAI balance of the configured wallet.

**Example**:
```bash
npm run actor -- borrower check-balance
```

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
