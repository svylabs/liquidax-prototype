# GhostBuffer Documentation

`GhostBuffer` is a liquidation protection contract designed to be funded by multiple underwriters or self-funded by the borrower. It employs a "Fill or Kill" strategy to ensure that protection is only activated when sufficient collateral is committed within a specified timeframe.

> [!NOTE]
> For a detailed comparison of the two pricing and funding models (Manual vs. Instant), see [Liquidation Protection Models](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/Liquidation-Protection-Models.md).

## Key Features

- **Per-Loan Protection**: Each `GhostBuffer` instance is dedicated to a specific loan (identified by its owner or a unique ID).
- **Multi-Underwriter Funding**: Multiple participants can contribute collateral to the buffer.
- **Fill or Kill Strategy**:
    - **Activation Period**: The borrower defines a `fillDuration`.
    - **Minimum Requirements**: The borrower defines a `minimumBuffer`.
    - **Outcome**: If the `minimumBuffer` is met within the `fillDuration`, the buffer is activated. Otherwise, underwriters can withdraw their funds.
- **Incentivized Participation**: 
    - The borrower pays a **premium** to underwriters.
    - Premium is distributed **proportionally** based on each underwriter's collateral contribution.
    - The borrower can **increase the premium** at any time to attract more underwriters.
- **Self-Funding**: The borrower can also contribute to the buffer, ensuring partial protection even if external underwriters aren't fully found (though they typically won't claim premium from themselves).

## Lifecycle

1. **Creation**: Borrower deploys `GhostBuffer` with `premium`, `fillDuration`, and `minimumBuffer`.
2. **Funding Phase**: Underwriters deposit collateral.
3. **Activation**:
    - If total collateral >= `minimumBuffer` before the deadline, anyone can call `activate()`.
    - Once activated, the funds are committed to protecting the loan.
4. **Kill (Failure)**:
    - If the deadline passes and `minimumBuffer` is not met, underwriters can call `withdraw()` to retrieve their collateral.
5. **Premium Claims**: Activated underwriters can claim their share of the premium.

## Functions

### `deposit()`
Allows underwriters to deposit ETH into the buffer.

### `activate()`
Checks if the `minimumBuffer` has been met within the `fillDuration`. If so, marks the buffer as `isActivated`.

### `withdraw()`
Allows contributors to withdraw their collateral if the buffer failed to activate within the specified time.

### `increasePremium()`
Allows the borrower to add more ETH to the premium pool.

### `claimPremium()`
Distributes the stored premium to an underwriter based on their share of the total collateral.
