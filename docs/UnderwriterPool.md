# UnderwriterPool Documentation

The `UnderwriterPool` is a smart contract that enables collective underwriting for `GhostBuffer` liquidation protection. It allows passive capital (stakers) to benefit from the expertise of a professional underwriter (manager) who selects or prices the most suitable loans to protect.

> [!NOTE]
> For a detailed comparison of the two pricing and funding models (Manual vs. Instant), see [Liquidation Protection Models](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/Liquidation-Protection-Models.md).

## Key Features

- **Two Modes of Underwriting**:
    - **1. Manual Selection (Borrower-Priced)**: The pool manager selects existing `GhostBuffer` contracts where borrowers have already set a premium. The pool acts as one of many potential underwriters.
    - **2. Instant Liquidity (Pool-Priced)**: Borrowers buy protection directly from the pool. The premium is determined by the pool's own internal pricing function (set by the manager).
- **Automated Deployment**: In Instant Liquidity mode, the pool automatically deploys and funds a new `GhostBuffer` for the borrower.
- **Value-per-Share Distribution**: All premiums (whether from manual selection or instant sales) accrue to the pool, increasing the share price for all stakers.

> [!TIP]
> To understand how these features are split between on-chain logic and frontend features, see [Protocol vs UI/UX](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/Protocol-vs-UI-UX.md).

## Lifecycle

1. **Staking**: Users deposit ETH, receiving shares based on the current `totalAssets / totalShares` ratio.
2. **Instant Protection Sale**: A borrower calls `buyProtection()`, paying the required premium. The pool deploys and funds a `GhostBuffer` immediately.
3. **Manual Deployment**: The manager calls `deploy()` to fund an existing `GhostBuffer`. This reduces the contract's liquid balance but increases `deployedFunds`.
4. **Yield Generation**: When the pool (as an underwriter) calls `claimPremium()` on a `GhostBuffer`, or when a borrower buys instant protection, the received ETH stays in the pool, increasing the share price.
4. **Resolution**:
    - **Success (Buffer Activated)**: Funds stay in the `GhostBuffer` as protection.
    - **Failure (Fill or Kill)**: The manager calls `reclaim()` on the pool, which calls `withdraw()` on the `GhostBuffer`, returning the ETH to the pool's liquid balance.
5. **Redemption**: Users call `withdraw()`, burning their shares for a pro-rata portion of the pool's liquid ETH.

## Functions

### `deposit()`
Stakes ETH and mints shares.

### `withdraw(uint256 shares)`
Burns shares and returns ETH. Fails if the required ETH exceeds the current liquid balance.

### `deploy(address buffer, uint256 amount)`
Manager-only. Deploys ETH to a `GhostBuffer`.

### `reclaim(address buffer)`
Returns collateral from a failed `GhostBuffer` to the pool.

### `buyProtection(uint256 amount, uint256 duration)`
Borrower-facing. Calculates and collects a **Dual-Fee** premium (Protocol Fee + APR Premium), then deploys and funds a new `GhostBuffer`.

### `setPricingParams(uint256 base, uint256 durationRate, uint256 poolAPR, uint256 optimalUtilization, uint256 surgeAPR)`
Manager-only. Updates the parameters used by the pricing function.
- **Duration Rate**: Daily protocol fee (Wad).
- **Pool APR**: Base yield for underwriters (Basis points).
- **Surge APR**: Multiplier applied when utilization exceeds the optimal threshold.

### `getPrice(uint256 amount, uint256 duration)`
Calculates the premium including utilization-based surge logic.

### `totalAssets()`
Returns the sum of liquid ETH and tracked deployed funds.
