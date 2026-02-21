# GBFR Protocol FAQ

Frequently asked questions about the Guardian Buffer Flash Reserve protocol and the Dynamic Band Model.

---

### 1. How is GBFR a "dynamic first-loss capital buffer"?

GBFR is defined by these three core characteristics:

*   **First-Loss**: In financial terms, "first-loss" means the capital that is at risk *before* the primary capital (the borrower's collateral) is touched. Whenever your Health Factor drops into the risk zone, the Ghost Buffer injects ETH into your vault. If the market continues to fall, the Underwriter's capital is the first to be sold or liquidated, protecting your original principal.
*   **Dynamic**: Unlike a static insurance policy that is used once and expires, GBFR is a bidirectional engine. It doesn't just inject capital during crashes; it **reclaims** capital during recoveries (when HF > 1.20). This "recharges" your safety stages automatically, keeping your protection active without requiring new premiums.
*   **Buffer**: It exists as an external liquidity reservoir that is bound to your vault but remains "off-balance sheet" until a stress event occurs, maximizing your capital efficiency.

---

### 2. Who pays the gas fees for automated rebalancing?

The **Sentinel Bounty Model** handles this. When you set up your protection, a small **Protocol Fee** (0.001 ETH/day) is paid into your contract's "Gas Tank." Every time a Sentinel (bot) triggers a rebalance or rescue, the contract pays them a **0.005 ETH Success Bounty**. This covers their gas costs and incentivizes them to prioritize your safety 24/7.

---

### 3. Can I still be liquidated?

While GBFR significantly reduces liquidation risk, it is not an absolute guarantee. Extreme "flash crashes"—where the price drops below the 1.0 threshold within a single block or faster than an oracle update—could theoretically bypass the 1.10 trigger. However, our use of high-priority Sentinel Bounties and the atomic **Flash Swap Backstop** provides the highest possible level of defense against such events.

---

### 4. Why is there a Dual-Fee structure?

We distinguish between **Infrastructure** and **Capital**:
1.  **Protocol Fee**: Covers the cost of the smart wallet, gas tank funding, and 24/7 sentinel monitoring.
2.  **Underwriter APR**: The market-based "rent" you pay to underwriters for reserving their capital specifically for your vault.

This split ensures transparency and keeps the protocol sustainable while providing competitive yields to liquidity providers.
