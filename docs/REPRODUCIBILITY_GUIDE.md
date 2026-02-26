# Liquidax Reproducibility Guide

This guide provides a comprehensive set of verified scenarios for testing the Liquidax protection protocol. Each scenario is documented in its own file with verbatim terminal outputs for every step.

## Verification Scenarios

| Scenario | Strategy | Mechanism | Documentation |
| :--- | :--- | :--- | :--- |
| **Scenario 1** | Dynamic Band | Collateral Injection | [repro-scenario-1-dynamic-injection.md](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/repro-scenario-1-dynamic-injection.md) |
| **Scenario 2** | Dynamic Band | Repay Debt | [repro-scenario-2-dynamic-repay.md](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/repro-scenario-2-dynamic-repay.md) |
| **Scenario 3** | One Shot | Collateral Injection | [repro-scenario-3-oneshot-injection.md](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/repro-scenario-3-oneshot-injection.md) |
| **Scenario 4** | One Shot | Repay Debt | [repro-scenario-4-oneshot-repay.md](file:///Users/sg/Documents/workspace/svylabs/liquidax-prototype/docs/repro-scenario-4-oneshot-repay.md) |

## Core Principles
1. **100% CLI Driven**: No background scripts or "magic" setup.
2. **Transparent Funding**: Every ETH wrap and DAI borrow is explicitly performed.
3. **Verbatim Outputs**: All guides include actual terminal logs from a successful localnet run.

## General Prerequisites
- Local Hardhat node running (`npm run localnet:prepare`)
- Compiled contracts (`npx hardhat compile`)
