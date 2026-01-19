# UnderwriterPool Documentation

The `UnderwriterPool` is a smart contract that enables collective underwriting for `GhostBuffer` liquidation protection. It allows passive capital (stakers) to benefit from the expertise of a professional underwriter (manager) who selects the most suitable loans to protect.

## Key Features

- **Professional Management**: A designated `manager` selects high-quality loans and deploys pool capital into their `GhostBuffer` contracts.
- **ERC20-like Staking**: Users deposit ETH into the pool and receive shares in return.
- **Value-per-Share Distribution**: Premiums earned by the pool from `GhostBuffer` contracts automatically increase the total ETH assets of the pool, thereby increasing the value of each share.
- **Risk Management**: The manager determines the optimal amount to commit to each buffer based on risk calculations.
- **Withdrawal Constraints**: Users can only withdraw if there is sufficient liquid ETH in the contract. If funds are deployed in active `GhostBuffer`s, they are considered "illiquid" until reclaimed or the buffer is resolved.

## Lifecycle

1. **Staking**: Users deposit ETH, receiving shares based on the current `totalAssets / totalShares` ratio.
2. **Deployment**: The manager calls `deploy()` to fund a `GhostBuffer`. This reduces the contract's liquid balance but increases `deployedFunds`.
3. **Yield Generation**: When the pool (as an underwriter) calls `claimPremium()` on a `GhostBuffer`, the received ETH stays in the pool, increasing the share price.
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

### `claimPremium(address buffer)`
Collects rewards from an active `GhostBuffer`.

### `totalAssets()`
Returns the sum of liquid ETH and tracked deployed funds.
