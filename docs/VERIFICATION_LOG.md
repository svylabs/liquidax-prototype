# Full Verification Log
Generated on Wed Mar 11 18:21:22 CET 2026
# Scenario 1
## Step: cp scenarios/test-cli-flow.json scenarios/scenario-1-reverify.json
```text
```

## Step: npx hardhat actor create --name Alice_S1 --role borrower --scenario scenarios/scenario-1-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  override existing env vars with { override: true }
[INFO] Creating actor Alice_S1 with role borrower in scenario scenarios/scenario-1-reverify.json...
[INFO] Funding Alice_S1 at 0x8b37FC8F492E33fAa9d73F69207a1c190391B32d with 1.0 ETH...
[SUCCESS] Actor Alice_S1 created and funded!
```

## Step: npx hardhat actor create --name Bob_S1 --role underwriter --scenario scenarios/scenario-1-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
[INFO] Creating actor Bob_S1 with role underwriter in scenario scenarios/scenario-1-reverify.json...
[INFO] Funding Bob_S1 at 0x2ae2D3ecA5952AcD7e4F0C210d967d08bBBBA8B2 with 1.0 ETH...
[SUCCESS] Actor Bob_S1 created and funded!
```

## Step: SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Funding Alice_S1 (0x8b37FC8F492E33fAa9d73F69207a1c190391B32d) with 100 ETH from deployer...
[SUCCESS] Funded Alice_S1.
```

## Step: SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[INFO] Funding Bob_S1 (0x2ae2D3ecA5952AcD7e4F0C210d967d08bBBBA8B2) with 100 ETH from deployer...
[SUCCESS] Funded Bob_S1.
```

## Step: SCENARIO=scenarios/scenario-1-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S1 (0x8b37FC8F492E33fAa9d73F69207a1c190391B32d)...
Whitelisting Bob_S1 (0x2ae2D3ecA5952AcD7e4F0C210d967d08bBBBA8B2)...
Poking spotter...
Maker setup complete.
```

## Step: npx hardhat pool deploy --name WethPool_S1 --asset WETH --actor Alice_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
[dotenv@17.2.3] injecting env (0) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[INFO] Deploying InstantUnderwriterPool 'WethPool_S1' with manager Alice_S1 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool_S1' deployed at: 0xed654bCE5C48E4fd4d6750Ca9070fD24D27825aE
```

## Step: npx hardhat loan open --name loan_S1 --actor Alice_S1 --eth 10 --dai 10000 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
[INFO] Using wallet: 0x8b37FC8F492E33fAa9d73F69207a1c190391B32d (Alice_S1)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x2D569Cb37EA81E40150fEdd803d13ae6cBC04F29
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'loan_S1' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Transaction sent: 0xf8fdecd2a95c70cdce8ad06b750b6fd440d5688ad010e10dec37588b503954cf
[INFO] Captured CDP ID: 32060
[SUCCESS] New DAI Balance: 10000.0 DAI
[INFO] Scenario scenarios/scenario-1-reverify.json updated with named loan 'loan_S1'.
```

## Step: npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0xe9d09ba1A22c632b174b24Bdd13b639151235652
```

## Step: npx hardhat gbufr setup --name gbufr_S1 --loan loan_S1 --mechanism CollateralInjection --strategy DynamicBand --duration 1 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Deploying GhostBuffer for borrower Alice_S1 (CDP: 32060)...
[INFO] Deployer: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, Balance: 5689.829557352798874661 ETH
[INFO] Args: borrower=0x8b37FC8F492E33fAa9d73F69207a1c190391B32d, fillDuration=604800, protectionDuration=86400, minBuffer=1000.0, asset=0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2, model=1, mech=0, strat=0, vat=0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b, spot=0x65C79fcB50Ca1594B025960e539eD7A9a6D434A3, cdpMgr=0x5ef30b9986345249bc32d8928b7ee64de9435e39, join=0x2f0b23f53734252bda2277357e97e1517d6b042a, cdpId=32060, trigger=1.1, target=1.2, useEthJoin=true, treasury=0x0000000000000000000000000000000000000000
An unexpected error occurred:

ProviderError: execution reverted: Invalid treasury
    at HttpProvider.request (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/providers/http.ts:116:21)
    at processTicksAndRejections (node:internal/process/task_queues:105:5)
    at async HardhatEthersProvider.estimateGas (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/@nomicfoundation/hardhat-ethers/src/internal/hardhat-ethers-provider.ts:246:27)
    at async Wallet.populateTransaction (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/ethers/src.ts/providers/abstract-signer.ts:106:28)
    at async Wallet.sendTransaction (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/ethers/src.ts/providers/abstract-signer.ts:252:21)
    at async ContractFactory.deploy (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/ethers/src.ts/contract/factory.ts:111:24)
    at async deployProtection (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/scripts/actors/bot.ts:98:24)
    at async SimpleTaskDefinition.action (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/tasks/scopes.ts:122:9)
    at async Environment._runTaskDefinition (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:351:14)
    at async Environment.run (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:184:14)
```

## Step: npx hardhat gbufr link --loan loan_S1 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
An unexpected error occurred:

Error: GhostBuffer gbufr_S1 not found in scenario
    at protectVault (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/scripts/actors/borrower.ts:184:23)
    at SimpleTaskDefinition.action (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/tasks/scopes.ts:144:27)
    at Environment._runTaskDefinition (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:351:35)
    at Environment.run (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:184:25)
    at main (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/cli/cli.ts:325:17)
```

## Step: SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Bob_S1 AMOUNT=20 npx hardhat run scripts/wrap-eth.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[INFO] Bob_S1 wrapping 20 ETH into WETH...
[SUCCESS] Bob_S1 now has WETH.
```

## Step: npx hardhat pool stake --name WethPool_S1 --actor Bob_S1 --amount 15.0 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[INFO] Bob_S1 staking 15.0 WETH in pool 'WethPool_S1'...
[SUCCESS] Successfully staked 15.0 WETH in pool 'WethPool_S1'
```

## Step: SCENARIO=scenarios/scenario-1-reverify.json ACTOR=Alice_S1 AMOUNT=5 npx hardhat run scripts/wrap-eth.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Alice_S1 wrapping 5 ETH into WETH...
[SUCCESS] Alice_S1 now has WETH.
```

## Step: npx hardhat pool fund --name WethPool_S1 --actor Alice_S1 --amount 1.0 --duration 86400 --gbufr gbufr_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
An unexpected error occurred:

Error: Protection address not found for gbufr_S1
    at buyProtectionFromPool (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/scripts/actors/pool.ts:117:28)
    at SimpleTaskDefinition.action (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/tasks/scopes.ts:216:15)
    at Environment._runTaskDefinition (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:351:35)
    at Environment.run (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:184:25)
    at main (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/cli/cli.ts:325:17)
```

## Step: npx hardhat oracle update --price 1050 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[INFO] Current Oracle Price: $3137.984999999999999999999999999
[INFO] Updating price to: 1050.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## Step: npx hardhat gbufr execute --loan loan_S1 --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
An unexpected error occurred:

Error: Loan 'loan_S1' does not have a protection contract linked. Use 'gbufr link' first.
    at topup (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/scripts/actors/bot.ts:257:32)
    at SimpleTaskDefinition.action (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/tasks/scopes.ts:152:20)
    at Environment._runTaskDefinition (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:351:35)
    at Environment.run (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:184:25)
    at main (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/cli/cli.ts:325:17)
```

## Step: npx hardhat oracle forward --seconds 86401 --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[INFO] Fast-forwarded time by 86401 seconds
```

## Step: npx hardhat gbufr emergency-exit --loan loan_S1 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-1-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
An unexpected error occurred:

Error: No protection linked to loan loan_S1
    at emergencyExit (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/scripts/actors/bot.ts:494:28)
    at SimpleTaskDefinition.action (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/tasks/scopes.ts:172:15)
    at Environment._runTaskDefinition (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:351:35)
    at Environment.run (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/core/runtime-environment.ts:184:25)
    at main (/Users/sg/Documents/workspace/svylabs/liquidax-prototype/node_modules/hardhat/src/internal/cli/cli.ts:325:17)
```

# Scenario 2
## Step: cp scenarios/test-cli-flow.json scenarios/scenario-2-reverify.json
```text
```

## Step: npx hardhat actor create --name Alice_S2 --role borrower --scenario scenarios/scenario-2-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Creating actor Alice_S2 with role borrower in scenario scenarios/scenario-2-reverify.json...
[INFO] Funding Alice_S2 at 0xcc0E14A6d3074dbc91C92e86F9d5aF7a9e391902 with 1.0 ETH...
[SUCCESS] Actor Alice_S2 created and funded!
```

## Step: npx hardhat actor create --name Bob_S2 --role underwriter --scenario scenarios/scenario-2-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[INFO] Creating actor Bob_S2 with role underwriter in scenario scenarios/scenario-2-reverify.json...
[INFO] Funding Bob_S2 at 0xf02dCAA614793a89167594aB66e36bAe808B1Df7 with 1.0 ETH...
[SUCCESS] Actor Bob_S2 created and funded!
```

## Step: SCENARIO=scenarios/scenario-2-reverify.json ACTOR=Alice_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[INFO] Funding Alice_S2 (0xcc0E14A6d3074dbc91C92e86F9d5aF7a9e391902) with 100 ETH from deployer...
[SUCCESS] Funded Alice_S2.
```

## Step: SCENARIO=scenarios/scenario-2-reverify.json ACTOR=Bob_S2 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Funding Bob_S2 (0xf02dCAA614793a89167594aB66e36bAe808B1Df7) with 100 ETH from deployer...
[SUCCESS] Funded Bob_S2.
```

## Step: SCENARIO=scenarios/scenario-2-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S2 (0xcc0E14A6d3074dbc91C92e86F9d5aF7a9e391902)...
Whitelisting Bob_S2 (0xf02dCAA614793a89167594aB66e36bAe808B1Df7)...
Poking spotter...
Maker setup complete.
```

## Step: npx hardhat gbufr init --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0x6ecbc541f2fB1498b6b23772Ec1528dDdEdaDE64
[SUCCESS] ProtocolTreasury deployed at: 0x66D5888faB880a7408174dbB3dbB0Dc6bD2a3c02
```

## Step: npx hardhat pool deploy --name DaiPool_S2 --asset DAI --actor Alice_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Deploying InstantUnderwriterPool 'DaiPool_S2' with manager Alice_S2 for asset DAI...
[SUCCESS] InstantUnderwriterPool 'DaiPool_S2' deployed at: 0xF594878665af7F5A5C9b16312f2D658Afd1374Ba
```

## Step: npx hardhat loan open --name bob_liquidity --actor Bob_S2 --eth 20 --dai 30000 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Using wallet: 0xf02dCAA614793a89167594aB66e36bAe808B1Df7 (Bob_S2)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x9E4fc928610508A18C541c524FA3D9535D98b4e8
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'bob_liquidity' depositing 20 ETH and borrowing 30000 DAI...
[INFO] Transaction sent: 0x4995d6c0252748afdeed719c10f51e3e5576224ba139b97c3f3dd4c4fa95ee70
[INFO] Captured CDP ID: 32061
[SUCCESS] New DAI Balance: 30000.0 DAI
[INFO] Scenario scenarios/scenario-2-reverify.json updated with named loan 'bob_liquidity'.
```

## Step: npx hardhat loan open --name loan_S2 --actor Alice_S2 --eth 10 --dai 10000 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Using wallet: 0xcc0E14A6d3074dbc91C92e86F9d5aF7a9e391902 (Alice_S2)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xafffC0074821EA27A8c0dDAe31987A53cA9c27d4
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'loan_S2' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Transaction sent: 0xe9534118ce058064b867a62a45292e150115edc66fd6aef1df93d154605040f7
[INFO] Captured CDP ID: 32062
[SUCCESS] New DAI Balance: 10000.0 DAI
[INFO] Scenario scenarios/scenario-2-reverify.json updated with named loan 'loan_S2'.
```

## Step: npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0x11A5396515c7b7FaD8152b42f099335F98cCA82c
```

## Step: npx hardhat gbufr setup --name gbufr_S2 --loan loan_S2 --mechanism RepayDebt --strategy DynamicBand --duration 1 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[INFO] Deploying GhostBuffer for borrower Alice_S2 (CDP: 32062)...
[INFO] Deployer: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, Balance: 5489.827988317787891416 ETH
[INFO] Args: borrower=0xcc0E14A6d3074dbc91C92e86F9d5aF7a9e391902, fillDuration=604800, protectionDuration=86400, minBuffer=1000.0, asset=0x6b175474e89094c44da98b954eedeac495271d0f, model=1, mech=1, strat=0, vat=0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b, spot=0x65C79fcB50Ca1594B025960e539eD7A9a6D434A3, cdpMgr=0x5ef30b9986345249bc32d8928b7ee64de9435e39, join=0x9759a6ac90977b93b58547b4a71c78317f391a28, cdpId=32062, trigger=1.1, target=1.2, useEthJoin=false, treasury=0x66D5888faB880a7408174dbB3dbB0Dc6bD2a3c02
[SUCCESS] GhostBuffer 'gbufr_S2' setup at: 0x97886B5E46dEA1AEB24329EC08550B829bF37BB2
```

## Step: npx hardhat gbufr link --loan loan_S2 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[INFO] Transferring Vault 32062 (Loan: loan_S2) to ProtectionContract 0x97886B5E46dEA1AEB24329EC08550B829bF37BB2 via Proxy...
[INFO] Proxy Addr: 0xafffC0074821EA27A8c0dDAe31987A53cA9c27d4
[INFO] Give Calldata: 0x1d10f2310000000000000000000000005ef30b9986345249bc32d8928b7ee64de9435e390000000000000000000000000000000000000000000000000000000000007d3e00000000000000000000000097886b5e46dea1aeb24329ec08550b829bf37bb2
[SUCCESS] Vault 32062 (Loan: loan_S2) protected! Ownership transferred to 0x97886B5E46dEA1AEB24329EC08550B829bF37BB2 (Gbufr: gbufr_S2)
```

## Step: npx hardhat pool stake --name DaiPool_S2 --actor Bob_S2 --amount 20000 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
[INFO] Bob_S2 staking 20000 DAI in pool 'DaiPool_S2'...
[SUCCESS] Successfully staked 20000 DAI in pool 'DaiPool_S2'
```

## Step: npx hardhat pool fund --name DaiPool_S2 --actor Alice_S2 --amount 2000.0 --duration 86400 --gbufr gbufr_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[INFO] Underwriter Premium: 0.821917808219178082 DAI, Protocol Fee: 0.01 ETH
[INFO] Alice_S2 purchasing protection from pool 'DaiPool_S2'...
[INFO] Approving 0.821917808219178082 for premium...
[INFO] Pushing lease fee: 0.01 ETH
[SUCCESS] Protection purchased from 'DaiPool_S2' and GhostBuffer funded!
```

## Step: npx hardhat oracle update --price 1050 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[INFO] Current Oracle Price: $3137.984999999999999999999999999
[INFO] Updating price to: 1050.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## Step: npx hardhat gbufr execute --loan loan_S2 --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[INFO] Bot default triggers protection for loan 'loan_S2'...
[INFO] Initializing wallet for default...
[INFO] Wallet for default is 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
[INFO] Wallet ETH balance: 5489.823444004756081225 ETH
[INFO] Attaching protection at 0x97886B5E46dEA1AEB24329EC08550B829bF37BB2...
[INFO] Buffer status: 0.0 / 2000.0 DAI used
[INFO] Calling protect()...
[INFO] Encoded calldata: 0x2dcd05b8
[INFO] Tx hash: 0x73563dde23810de10f1a4be75cdfc08996bade0400161e6043526b85c47754f8
[INFO] >>> INJECTED: 2000.0 DAI into Vault
[SUCCESS] Rescued: 0.724137931034482758 -> 0.905172413793103448
[INFO] Amount injected: 2000.0 DAI
[SUCCESS] Protection routine completed for loan 'loan_S2'!
```

## Step: npx hardhat oracle forward --seconds 86401 --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[INFO] Fast-forwarded time by 86401 seconds
```

## Step: npx hardhat gbufr emergency-exit --loan loan_S2 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-2-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[INFO] Triggering emergency exit for loan loan_S2 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S2
```

# Scenario 3
## Step: cp scenarios/test-cli-flow.json scenarios/scenario-3-reverify.json
```text
```

## Step: npx hardhat actor create --name Alice_S3 --role borrower --scenario scenarios/scenario-3-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[INFO] Creating actor Alice_S3 with role borrower in scenario scenarios/scenario-3-reverify.json...
[INFO] Funding Alice_S3 at 0x420ABe8d29Df8ca6af119890abfE4ADA4d55a3d8 with 1.0 ETH...
[SUCCESS] Actor Alice_S3 created and funded!
```

## Step: npx hardhat actor create --name Bob_S3 --role underwriter --scenario scenarios/scenario-3-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[INFO] Creating actor Bob_S3 with role underwriter in scenario scenarios/scenario-3-reverify.json...
[INFO] Funding Bob_S3 at 0x52987Ac9c35cD593BE38Ac17Be90dF49086fBc8D with 1.0 ETH...
[SUCCESS] Actor Bob_S3 created and funded!
```

## Step: SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[INFO] Funding Alice_S3 (0x420ABe8d29Df8ca6af119890abfE4ADA4d55a3d8) with 100 ETH from deployer...
[SUCCESS] Funded Alice_S3.
```

## Step: SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Bob_S3 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[INFO] Funding Bob_S3 (0x52987Ac9c35cD593BE38Ac17Be90dF49086fBc8D) with 100 ETH from deployer...
[SUCCESS] Funded Bob_S3.
```

## Step: npx hardhat gbufr init --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0x52e8ED5e47544b9Cf92f744EaAe0B1438B91Bb70
[SUCCESS] ProtocolTreasury deployed at: 0xfa0F1F98FD102c4a8B4b458de3c80a9415D557D3
```

## Step: SCENARIO=scenarios/scenario-3-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S3 (0x420ABe8d29Df8ca6af119890abfE4ADA4d55a3d8)...
Whitelisting Bob_S3 (0x52987Ac9c35cD593BE38Ac17Be90dF49086fBc8D)...
Poking spotter...
Maker setup complete.
```

## Step: npx hardhat pool deploy --name WethPool_S3 --asset WETH --actor Alice_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 prevent committing .env to code: https://dotenvx.com/precommit
[dotenv@17.2.3] injecting env (0) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[INFO] Deploying InstantUnderwriterPool 'WethPool_S3' with manager Alice_S3 for asset WETH...
[SUCCESS] InstantUnderwriterPool 'WethPool_S3' deployed at: 0x92e674A112Ddfb6431aAb799c97e9022645328D0
```

## Step: npx hardhat loan open --name loan_S3 --actor Alice_S3 --eth 10 --dai 10000 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[INFO] Using wallet: 0x420ABe8d29Df8ca6af119890abfE4ADA4d55a3d8 (Alice_S3)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xf5aa778a5dDF144fFd0DbCc989533c9D38D4D22E
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'loan_S3' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Transaction sent: 0xc3d5381ebec491e9b6523dfcfa02f1f435a6c090239f49d8a68eaa10c803bd61
[INFO] Captured CDP ID: 32063
[SUCCESS] New DAI Balance: 10000.0 DAI
[INFO] Scenario scenarios/scenario-3-reverify.json updated with named loan 'loan_S3'.
```

## Step: npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0x78219333CB8C2300392B1B12fF8a9213F5f80Ff1
```

## Step: npx hardhat gbufr setup --name gbufr_S3 --loan loan_S3 --mechanism CollateralInjection --strategy OneShot --duration 1 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[INFO] Deploying GhostBuffer for borrower Alice_S3 (CDP: 32063)...
[INFO] Deployer: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, Balance: 5289.821479991742333134 ETH
[INFO] Args: borrower=0x420ABe8d29Df8ca6af119890abfE4ADA4d55a3d8, fillDuration=604800, protectionDuration=86400, minBuffer=1000.0, asset=0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2, model=1, mech=0, strat=1, vat=0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b, spot=0x65C79fcB50Ca1594B025960e539eD7A9a6D434A3, cdpMgr=0x5ef30b9986345249bc32d8928b7ee64de9435e39, join=0x2f0b23f53734252bda2277357e97e1517d6b042a, cdpId=32063, trigger=1.1, target=1.2, useEthJoin=true, treasury=0xfa0F1F98FD102c4a8B4b458de3c80a9415D557D3
[SUCCESS] GhostBuffer 'gbufr_S3' setup at: 0x2A90E4e1610d6e020E52abfbe1eD0961fB310BAf
```

## Step: npx hardhat gbufr link --loan loan_S3 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[INFO] Transferring Vault 32063 (Loan: loan_S3) to ProtectionContract 0x2A90E4e1610d6e020E52abfbe1eD0961fB310BAf via Proxy...
[INFO] Proxy Addr: 0xf5aa778a5dDF144fFd0DbCc989533c9D38D4D22E
[INFO] Give Calldata: 0x1d10f2310000000000000000000000005ef30b9986345249bc32d8928b7ee64de9435e390000000000000000000000000000000000000000000000000000000000007d3f0000000000000000000000002a90e4e1610d6e020e52abfbe1ed0961fb310baf
[SUCCESS] Vault 32063 (Loan: loan_S3) protected! Ownership transferred to 0x2A90E4e1610d6e020E52abfbe1eD0961fB310BAf (Gbufr: gbufr_S3)
```

## Step: SCENARIO=scenarios/scenario-3-reverify.json ACTOR=Alice_S3 AMOUNT=10 npx hardhat run scripts/wrap-eth.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[INFO] Alice_S3 wrapping 10 ETH into WETH...
[SUCCESS] Alice_S3 now has WETH.
```

## Step: npx hardhat pool stake --name WethPool_S3 --actor Alice_S3 --amount 5.0 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Alice_S3 staking 5.0 WETH in pool 'WethPool_S3'...
[SUCCESS] Successfully staked 5.0 WETH in pool 'WethPool_S3'
```

## Step: npx hardhat pool fund --name WethPool_S3 --actor Alice_S3 --amount 1.0 --duration 86400 --gbufr gbufr_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🗂️ backup and recover secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Underwriter Premium: 0.000410958904109589 WETH, Protocol Fee: 0.01 ETH
[INFO] Alice_S3 purchasing protection from pool 'WethPool_S3'...
[INFO] Approving 0.000410958904109589 for premium...
[INFO] Pushing lease fee: 0.01 ETH
[SUCCESS] Protection purchased from 'WethPool_S3' and GhostBuffer funded!
```

## Step: npx hardhat oracle update --price 1050 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Current Oracle Price: $3137.984999999999999999999999999
[INFO] Updating price to: 1050.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## Step: npx hardhat gbufr execute --loan loan_S3 --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[INFO] Bot default triggers protection for loan 'loan_S3'...
[INFO] Initializing wallet for default...
[INFO] Wallet for default is 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
[INFO] Wallet ETH balance: 5289.816935678710522943 ETH
[INFO] Attaching protection at 0x2A90E4e1610d6e020E52abfbe1eD0961fB310BAf...
[INFO] Buffer status: 0.0 / 1.0 WETH used
[INFO] Calling protect()...
[INFO] Encoded calldata: 0x2dcd05b8
[INFO] Tx hash: 0x97645bd3d25b0ead8ef0ae1b0172eed337de04b5d4078560ea328cd6ebbe1ee4
[INFO] >>> INJECTED: 1.0 WETH into Vault
[SUCCESS] Rescued: 0.724137931034482758 -> 0.796551724137931034
[INFO] Amount injected: 1.0 WETH
[SUCCESS] Protection routine completed for loan 'loan_S3'!
```

## Step: npx hardhat oracle forward --seconds 86401 --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[INFO] Fast-forwarded time by 86401 seconds
```

## Step: npx hardhat gbufr emergency-exit --loan loan_S3 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-3-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[INFO] Triggering emergency exit for loan loan_S3 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S3
```

# Scenario 4
## Step: cp scenarios/test-cli-flow.json scenarios/scenario-4-reverify.json
```text
```

## Step: npx hardhat actor create --name Alice_S4 --role borrower --scenario scenarios/scenario-4-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
[INFO] Creating actor Alice_S4 with role borrower in scenario scenarios/scenario-4-reverify.json...
[INFO] Funding Alice_S4 at 0x533b3496537855c6754dB0b011BE9CA0B9d7fB09 with 1.0 ETH...
[SUCCESS] Actor Alice_S4 created and funded!
```

## Step: npx hardhat actor create --name Bob_S4 --role underwriter --scenario scenarios/scenario-4-reverify.json
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔄 add secrets lifecycle management: https://dotenvx.com/ops
[INFO] Creating actor Bob_S4 with role underwriter in scenario scenarios/scenario-4-reverify.json...
[INFO] Funding Bob_S4 at 0xD21e50B0808e3445028896e77A6B885333906b0a with 1.0 ETH...
[SUCCESS] Actor Bob_S4 created and funded!
```

## Step: SCENARIO=scenarios/scenario-4-reverify.json ACTOR=Alice_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[INFO] Funding Alice_S4 (0x533b3496537855c6754dB0b011BE9CA0B9d7fB09) with 100 ETH from deployer...
[SUCCESS] Funded Alice_S4.
```

## Step: SCENARIO=scenarios/scenario-4-reverify.json ACTOR=Bob_S4 AMOUNT=100 npx hardhat run scripts/fund-actor.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[INFO] Funding Bob_S4 (0xD21e50B0808e3445028896e77A6B885333906b0a) with 100 ETH from deployer...
[SUCCESS] Funded Bob_S4.
```

## Step: npx hardhat gbufr init --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Deploying Protocol Architecture...
[SUCCESS] ProtocolGovernance deployed at: 0xEabe9e688689cB53De9bEcc2D27cd6bC517c3935
[SUCCESS] ProtocolTreasury deployed at: 0x0f39eBC66287dA2f4b67F4b168061bd909b3c5dc
```

## Step: SCENARIO=scenarios/scenario-4-reverify.json npx hardhat run scripts/setup-maker.ts --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
OSM Addr: 0x81FE72B5A8d1A857d176C3E7d5Bd2679A9B85763
Deployer made ward on OSM.
Whitelisting Alice_S4 (0x533b3496537855c6754dB0b011BE9CA0B9d7fB09)...
Whitelisting Bob_S4 (0xD21e50B0808e3445028896e77A6B885333906b0a)...
Poking spotter...
Maker setup complete.
```

## Step: npx hardhat pool deploy --name DaiPool_S4 --asset DAI --actor Alice_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' }
[INFO] Deploying InstantUnderwriterPool 'DaiPool_S4' with manager Alice_S4 for asset DAI...
[SUCCESS] InstantUnderwriterPool 'DaiPool_S4' deployed at: 0x251D9BB5f446f200e9A2888C59330DC1A412D612
```

## Step: npx hardhat loan open --name bob_liquidity_S4 --actor Bob_S4 --eth 20 --dai 30000 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[INFO] Using wallet: 0xD21e50B0808e3445028896e77A6B885333906b0a (Bob_S4)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0xCA6ed5d7E49Fd08cbC8EFE7eb077d7Bf2599757f
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'bob_liquidity_S4' depositing 20 ETH and borrowing 30000 DAI...
[INFO] Transaction sent: 0xb301683749ece8e61de5ca6a0d00b9b3b9ec781339b8bfd5d7b6bb87b660efd7
[INFO] Captured CDP ID: 32064
[SUCCESS] New DAI Balance: 30000.0 DAI
[INFO] Scenario scenarios/scenario-4-reverify.json updated with named loan 'bob_liquidity_S4'.
```

## Step: npx hardhat loan open --name loan_S4 --actor Alice_S4 --eth 10 --dai 10000 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔐 encrypt with Dotenvx: https://dotenvx.com
[INFO] Using wallet: 0x533b3496537855c6754dB0b011BE9CA0B9d7fB09 (Alice_S4)
[INFO] No DSProxy found. Building one...
[INFO] DSProxy built at: 0x015802De682E823e0Dc85D505F0628AB0E989afe
[INFO] DEBUG: Dust Limit for ETH-A is 7500 DAI
[INFO] Opening named loan 'loan_S4' depositing 10 ETH and borrowing 10000 DAI...
[INFO] Transaction sent: 0x6b98858672cc48e085768091f6bb8dbd18907875d9c9be698ec11eafdd1383cd
[INFO] Captured CDP ID: 32065
[SUCCESS] New DAI Balance: 10000.0 DAI
[INFO] Scenario scenarios/scenario-4-reverify.json updated with named loan 'loan_S4'.
```

## Step: npx hardhat gbufr deploy-strategy --name SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🛠️  run anywhere with `dotenvx run -- yourcommand`
[INFO] Deploying strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Strategy SimpleDiscountRecoveryStrategy deployed at: 0xE08eB087BFe6Acb4f4e76c6A624b2e2e231514F4
```

## Step: npx hardhat gbufr setup --name gbufr_S4 --loan loan_S4 --mechanism RepayDebt --strategy OneShot --duration 1 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[INFO] Deploying GhostBuffer for borrower Alice_S4 (CDP: 32065)...
[INFO] Deployer: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, Balance: 5089.815027126697163079 ETH
[INFO] Args: borrower=0x533b3496537855c6754dB0b011BE9CA0B9d7fB09, fillDuration=604800, protectionDuration=86400, minBuffer=1000.0, asset=0x6b175474e89094c44da98b954eedeac495271d0f, model=1, mech=1, strat=1, vat=0x35d1b3f3d7966a1dfe207aa4514c12a259a0492b, spot=0x65C79fcB50Ca1594B025960e539eD7A9a6D434A3, cdpMgr=0x5ef30b9986345249bc32d8928b7ee64de9435e39, join=0x9759a6ac90977b93b58547b4a71c78317f391a28, cdpId=32065, trigger=1.1, target=1.2, useEthJoin=false, treasury=0x0f39eBC66287dA2f4b67F4b168061bd909b3c5dc
[SUCCESS] GhostBuffer 'gbufr_S4' setup at: 0x80F975B4c9f2bcEBe86c80819B37877D2Be26B9B
```

## Step: npx hardhat gbufr link --loan loan_S4 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[INFO] Transferring Vault 32065 (Loan: loan_S4) to ProtectionContract 0x80F975B4c9f2bcEBe86c80819B37877D2Be26B9B via Proxy...
[INFO] Proxy Addr: 0x015802De682E823e0Dc85D505F0628AB0E989afe
[INFO] Give Calldata: 0x1d10f2310000000000000000000000005ef30b9986345249bc32d8928b7ee64de9435e390000000000000000000000000000000000000000000000000000000000007d4100000000000000000000000080f975b4c9f2bcebe86c80819b37877d2be26b9b
[SUCCESS] Vault 32065 (Loan: loan_S4) protected! Ownership transferred to 0x80F975B4c9f2bcEBe86c80819B37877D2Be26B9B (Gbufr: gbufr_S4)
```

## Step: npx hardhat pool stake --name DaiPool_S4 --actor Bob_S4 --amount 20000 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  enable debug logging with { debug: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[INFO] Bob_S4 staking 20000 DAI in pool 'DaiPool_S4'...
[SUCCESS] Successfully staked 20000 DAI in pool 'DaiPool_S4'
```

## Step: npx hardhat pool fund --name DaiPool_S4 --actor Alice_S4 --amount 2500.0 --duration 86400 --gbufr gbufr_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ✅ audit secrets and track compliance: https://dotenvx.com/ops
[INFO] Underwriter Premium: 1.027397260273972602 DAI, Protocol Fee: 0.01 ETH
[INFO] Alice_S4 purchasing protection from pool 'DaiPool_S4'...
[INFO] Approving 1.027397260273972602 for premium...
[INFO] Pushing lease fee: 0.01 ETH
[SUCCESS] Protection purchased from 'DaiPool_S4' and GhostBuffer funded!
```

## Step: npx hardhat oracle update --price 1050 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  write to custom object with { processEnv: myObject }
[INFO] Current Oracle Price: $3137.984999999999999999999999999
[INFO] Updating price to: 1050.00 (Manual)
[SUCCESS] Oracle price updated successfully!
```

## Step: npx hardhat gbufr execute --loan loan_S4 --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: ⚙️  load multiple .env files with { path: ['.env.local', '.env'] }
[INFO] Bot default triggers protection for loan 'loan_S4'...
[INFO] Initializing wallet for default...
[INFO] Wallet for default is 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
[INFO] Wallet ETH balance: 5089.810482801665352804 ETH
[INFO] Attaching protection at 0x80F975B4c9f2bcEBe86c80819B37877D2Be26B9B...
[INFO] Buffer status: 0.0 / 2500.0 DAI used
[INFO] Calling protect()...
[INFO] Encoded calldata: 0x2dcd05b8
[INFO] Tx hash: 0xc38c000c95076ad4fbe53eabddffc4def5972b549bcaeae367afb0cc9bdde953
[INFO] >>> INJECTED: 2500.0 DAI into Vault
[SUCCESS] Rescued: 0.724137931034482758 -> 0.965517241379310344
[INFO] Amount injected: 2500.0 DAI
[SUCCESS] Protection routine completed for loan 'loan_S4'!
```

## Step: npx hardhat oracle forward --seconds 86401 --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: ⚙️  override existing env vars with { override: true }
[dotenv@17.2.3] injecting env (0) from .env -- tip: 🔑 add access controls to secrets: https://dotenvx.com/ops
[INFO] Fast-forwarded time by 86401 seconds
```

## Step: npx hardhat gbufr emergency-exit --loan loan_S4 --strategy SimpleDiscountRecoveryStrategy --scenario scenarios/scenario-4-reverify.json --network localnet
```text
WARNING: You are currently using Node.js v23.6.1, which is not supported by Hardhat. This can lead to unexpected behavior. See https://v2.hardhat.org/nodejs-versions


[dotenv@17.2.3] injecting env (3) from .env -- tip: 👥 sync secrets across teammates & machines: https://dotenvx.com/ops
[dotenv@17.2.3] injecting env (0) from .env -- tip: 📡 add observability to secrets: https://dotenvx.com/ops
[INFO] Triggering emergency exit for loan loan_S4 using strategy SimpleDiscountRecoveryStrategy...
[SUCCESS] Emergency exit triggered for loan loan_S4
```

