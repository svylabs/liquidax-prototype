# Protocol Layer vs UI/UX Layer

This document outlines the separation of concerns between the on-chain Protocol Layer and the off-chain UI/UX Layer for the GhostBuffer ecosystem.

---

## 1. Protocol Layer (On-Chain)

The Protocol Layer is responsible for the **Enforcement of Rules**, **Trustless Asset Management**, and **Immutable State**.

### Core Responsibilities
- **Asset Custody**: Securely holding ETH/Tokens for underwriters (in the Pool) and borrowers (in GhostBuffers).
- **Consensus & Logic**:
    - Enforcing "Fill or Kill" deadlines.
    - Calculating pro-rata premium distributions.
    - Minting and burning shares for the `UnderwriterPool`.
- **Pricing Enforcement**: Executing the `getPrice` logic for instant liquidity to ensure the pool is compensated fairly before deploying capital.
- **HF Agnosticism**: The protocol does not enforce standardized Health Factors, allowing any target HF to be specified upon deployment.
- **Permissioning**: Restricting manager-only functions (like manual deployment or setting pricing parameters).
- **Communication (Events)**: Emitting logs (`Staked`, `Activated`, `Deployed`) so that off-chain systems can track activity.

---

## 2. UI / UX Layer (Off-Chain)

The UI/UX Layer is responsible for **Complexity Abstraction**, **Decision Support**, and **Human-Friendly Interaction**.

### Core Responsibilities
- **Pricing Strategy & Simulation**:
    - **Borrower Side**: Helping a borrower calculate an "Attractive Premium" that is high enough to attract underwriters but low enough to remain cost-effective.
    - **HF Selection**: Providing standardized "fixed slabs" for Health Factor selection to simplify the user experience, while translating them to specific values for the protocol.
    - **Simulation**: Animating how a `GhostBuffer` activation would lower a vault's liquidation price in real-time.
- **Risk Visualization**:
    - Displaying "Progress Bars" for pending `GhostBuffer` activations.
    - Showing historical "Fill Rates" to help underwriters gauge the likelihood of activation.
- **Discovery**:
    - A marketplace UI where underwriters can browse active `GhostBuffer` requests and sort by Premium, Duration, or Collateral Type.
- **Notification System**:
    - Alerting underwriters when a buffer they funded has been "Killed" and funds are available for withdrawal.
    - Alerting borrowers when their protection is near its expiry date.
- **Batching & Gas Optimization**:
    - Using EIP-712 signatures or multicall to bundle actions (e.g., Wrap ETH + Buy Protection) into a single user click.

---

## Summary Table

| Feature | Protocol Layer | UI / UX Layer |
| :--- | :--- | :--- |
| **Trust** | Trustless (Code is Law) | Reliable (Data Presentation) |
| **Pricing** | Executes the math | Recommends the parameters |
| **Safety** | Prevents double-spending/illegal withdrawals | Warns about high slippage or low liquidity |
| **Speed** | Block-time dependent | Instant feedback (optimistic updates) |
| **Data** | Current state + Events | Indexing, History, and Charts |
