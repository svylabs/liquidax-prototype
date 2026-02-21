# Whitepaper Revision Changelog: v0.4 to v0.5 (Band Model)

This document tracks the rationale and specific updates made to the GBFR Whitepaper to align it with the **Dynamic Band Model** and the **Dual-Fee Pricing** implementation.

## 1. Shift to Dynamic Rebalancing (Section 3 & 5)
*   **Change**: Replaced the "Static Buffer" and "Immediate Deployment" narrative with the **Bidirectional Band Engine** (1.10 - 1.15 - 1.20 HF).
*   **Reason**: The prototype implementation proved that active rebalancing (Injection and Reclamation) is superior for capital efficiency compared to one-time buffer deposits.

## 2. Formalized Dual-Fee Architecture (Section 4)
*   **Change**: Introduced the **Protocol Fee (Daily)** and **Underwriter Return (APR)** distinction.
*   **Reason**: Explicitly separates infrastructure/automation costs from capital-leasing costs, providing transparency to the borrower and predictable yields for the underwriter.

## 3. Autonomous Gas Management (Section 3.3)
*   **Change**: Added the **Gas Tank** and **Sentinel Success Bounty** logic to the Guardian section.
*   **Reason**: Addresses the critical issue of "Who pays gas for automation?" by creating a prepaid, incentive-aligned market for Sentinels.

## 4. Emergency "Backstop" Refinement (Section 6.2)
*   **Change**: Redefined the Flash Swap as an **Auto-Refill Backstop** (deleveraging during crashes) rather than just a settlement tool at expiry.
*   **Reason**: Aligns with the current code where flash swaps are used as a last-resort safety mechanism to keep the loan alive and refill the buffer atomically.

## 5. Capital Skimming & Yield (Section 1 & 2)
*   **Change**: Introduced the concept of **Idle Equity** and the ability for borrowers to "skim" gains during bull runs.
*   **Reason**: Highlights the unique "Efficiency Ceiling" value prop where the system doesn't just protect against drops, but also optimizes capital during rises.
