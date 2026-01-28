import { ethers } from "ethers";
import { Actor, Borrower, Underwriter, LoanLifecycleModel, LoanState, InstantUnderwriterPoolModel, Oracle, PriceOracleModel } from "./models/loan-lifecycle";

async function runScenarioA() {
    console.log("\n--- SCENARIO A: Happy Path (No Liquidation) ---");
    const alice = new Borrower("Alice", "10.0");
    const bob = new Underwriter("Bob", "5.0");
    const charlie = new Underwriter("Charlie", "5.0");

    const loan = new LoanLifecycleModel(alice, "vault-1");
    console.log("Setup: Alice deposits 2 ETH and borrows 1,000 DAI.");
    loan.depositCollateral(ethers.parseEther("2.0"));
    loan.borrow(ethers.parseEther("1000"));

    loan.configure({
        fillDuration: 3600,
        minimumBuffer: ethers.parseEther("2.0"),
        premium: ethers.parseEther("0.5"),
        triggerHF: 1.2,
        targetHF: 1.5
    });

    console.log("Initial state configured. Alice paid 0.5 ETH premium.");

    loan.ghostBuffer?.deposit(bob, ethers.parseEther("1.0"));
    loan.ghostBuffer?.deposit(charlie, ethers.parseEther("1.0"));

    console.log("Bob and Charlie deposited 1.0 ETH each. Buffer reached.");
    loan.activate();
    console.log(`Loan is now ${loan.state}`);

    // Fast forward to expiry
    loan.settle("NO_LIQUIDATION", [alice, bob, charlie]);

    console.log("Alice Final ETH:", alice.getState().ethBalance);
    console.log("Bob Final ETH:", bob.getState().ethBalance);
    console.log("Charlie Final ETH:", charlie.getState().ethBalance);
}

async function runScenarioC() {
    console.log("\n--- SCENARIO C: Liquidation Path (Principal Lost) ---");
    const alice = new Borrower("Alice", "10.0");
    const bob = new Underwriter("Bob", "5.0");

    const loan = new LoanLifecycleModel(alice, "vault-2");
    loan.configure({
        fillDuration: 3600,
        minimumBuffer: ethers.parseEther("2.0"),
        premium: ethers.parseEther("0.5"),
        triggerHF: 1.2,
        targetHF: 1.5
    });

    loan.ghostBuffer?.deposit(bob, ethers.parseEther("2.0"));
    loan.activate();
    loan.trigger();

    // Settle with liquidation mid-way
    loan.settle("LIQUIDATION", [alice, bob]);

    console.log("Alice Final ETH:", alice.getState().ethBalance);
    console.log("Bob Final ETH:", bob.getState().ethBalance);
    console.log("Bob lost his 2.0 ETH principal but kept earned premium.");
}

async function runScenarioB2() {
    console.log("\n--- SCENARIO B2: Expiry Resolution (Waterfall) ---");
    const alice = new Borrower("Alice", "10.0");
    const bob = new Underwriter("Bob", "5.0");

    const loan = new LoanLifecycleModel(alice, "vault-3");
    loan.configure({
        fillDuration: 3600,
        minimumBuffer: ethers.parseEther("2.0"),
        premium: ethers.parseEther("1.0"),
        triggerHF: 1.2,
        targetHF: 1.5
    });

    loan.ghostBuffer?.deposit(bob, ethers.parseEther("2.0"));
    loan.activate();

    // Scenario: Expiry reached, HF low, borrower fails to restore
    console.log("[SIM] Expiry reached. Borrower fails to restore HF. Foreclosure initiated.");
    loan.settle("FORECLOSURE", [alice, bob]);

    console.log("Alice Final ETH:", alice.getState().ethBalance);
    console.log("Bob Final ETH:", bob.getState().ethBalance);
    console.log("Bob recovered principal + share of penalty (simulated).");
}

async function runInstantFundingScenario() {
    console.log("\n--- FUNDING BRANCH: Instant (Pool-Based) ---");
    const poolManager = new Actor("PoolManager", "100.0");
    const pool = new InstantUnderwriterPoolModel("LiquidityPool", "1000.0");
    const alice = new Borrower("Alice", "10.0");
    const bob = new Underwriter("Bob", "10.0");

    console.log("Initial: Bob stakes 10 ETH into the pool.");
    pool.stake(bob, ethers.parseEther("10.0"));

    const loan = new LoanLifecycleModel(alice, "vault-instant");
    loan.configure({
        fillDuration: 3600,
        minimumBuffer: ethers.parseEther("5.0"),
        premium: ethers.parseEther("1.0"),
        triggerHF: 1.2,
        targetHF: 1.5
    }, "INSTANT");

    console.log("Alice requests 5 ETH liquidity for 1 ETH premium.");
    pool.requestLiquidity(alice, ethers.parseEther("5.0"), ethers.parseEther("1.0"), loan.ghostBuffer!);

    console.log("Buffer activated instantly via pool.");
    loan.activate();
    console.log(`Loan is now ${loan.state}`);

    loan.settle("NO_LIQUIDATION", [pool]);

    console.log("Alice Final ETH:", alice.getState().ethBalance);
    console.log("Bob Final ETH:", bob.getState().ethBalance);
    console.log("Pool Final ETH:", pool.getState().ethBalance);
    console.log("Bob's share value increased due to Alice's premium.");
}

async function runFillOrKillTimeoutScenario() {
    console.log("\n--- FUNDING BRANCH: Fill-or-Kill (Timeout/Kill) ---");
    const alice = new Borrower("Alice", "10.0");
    const bob = new Underwriter("Bob", "10.0");

    const loan = new LoanLifecycleModel(alice, "vault-fok-fail");
    loan.configure({
        fillDuration: 3600,
        minimumBuffer: ethers.parseEther("5.0"),
        premium: ethers.parseEther("1.0"),
        triggerHF: 1.2,
        targetHF: 1.5
    }, "FOK");

    console.log("Alice paid 1 ETH premium. Bob deposits only 2 ETH (minBuffer is 5).");
    loan.ghostBuffer?.deposit(bob, ethers.parseEther("2.0"));

    console.log("Time passes... window ends.");
    const timeoutTime = loan.startTime + 3601 * 1000;

    try {
        loan.activate(timeoutTime);
    } catch (e: any) {
        console.log(`[SIM] Could not activate: ${e.message}`);
    }

    loan.kill(timeoutTime);
    console.log(`Loan state: ${loan.state}`);

    console.log("Refunding actors...");
    loan.ghostBuffer?.refund(alice);
    loan.ghostBuffer?.refund(bob);

    console.log("Alice Final ETH:", alice.getState().ethBalance);
    console.log("Bob Final ETH:", bob.getState().ethBalance);
    console.log("Alice got premium back, Bob got principal back.");
}

async function runOracleTriggerScenario() {
    console.log("\n--- FEATURE: Oracle Price Trigger ---");
    const oracle = new PriceOracleModel();
    const alice = new Borrower("Alice", "20.0");
    const bob = new Underwriter("Bob", "20.0");

    // Setup vault: 10 ETH collateral, 20,000 DAI debt
    // Price = 3000 -> Value = 30,000. HF = 30000 / (20000 * 1.5) = 1.0 (Wait, 1.5 is liquidation ratio)
    // 1 ETH = 3000 DAI. Collateral = 10 ETH = 30,000 DAI. Debt = 15,000 DAI.
    // HF = 30,000 / (15,000 * 1.5) = 30,000 / 22,500 = 1.33 (Safe)

    const ethPrice = ethers.parseEther("3000");
    oracle.setPrice("ETH", ethPrice);

    const loan = new LoanLifecycleModel(alice, "vault-oracle");

    console.log("Setup: Alice deposits 10 ETH and borrows 15,000 DAI.");
    loan.depositCollateral(ethers.parseEther("10.0"));
    loan.borrow(ethers.parseEther("15000"));

    loan.configure({
        fillDuration: 3600,
        minimumBuffer: ethers.parseEther("5.0"),
        premium: ethers.parseEther("1.0"),
        triggerHF: 1.2, // Trigger when HF <= 1.2
        targetHF: 1.5
    });

    loan.ghostBuffer?.deposit(bob, ethers.parseEther("5.0"));
    loan.activate();

    console.log(`Initial HF at $3000: ${loan.calculateHF(oracle.getPrice("ETH")).toFixed(2)}`);

    console.log("Market Crash! ETH price drops to $2500");
    oracle.setPrice("ETH", ethers.parseEther("2500"));
    const newHF = loan.calculateHF(oracle.getPrice("ETH"));
    console.log(`New HF at $2500: ${newHF.toFixed(2)}`);

    loan.checkTrigger(oracle.getPrice("ETH"));

    console.log(`HF after buffer injection: ${loan.calculateHF(oracle.getPrice("ETH")).toFixed(2)}`);

    loan.settle("NO_LIQUIDATION", [alice, bob]);
}

export async function main() {
    await runScenarioA();
    await runScenarioC();
    await runScenarioB2();
    await runInstantFundingScenario();
    await runFillOrKillTimeoutScenario();
    await runOracleTriggerScenario();
}

main().catch(console.error);
