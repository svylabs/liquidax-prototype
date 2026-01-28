import { ethers } from "ethers";

export enum LoanState {
    OPENED = "OPENED",
    CONFIGURED = "CONFIGURED",
    PENDING_FILL = "PENDING_FILL",
    ACTIVE = "ACTIVE",
    TRIGGERED = "TRIGGERED",
    EXPIRED = "EXPIRED",
    LIQUIDATED = "LIQUIDATED",
    SETTLED = "SETTLED",
    KILLED = "KILLED"
}

export interface ActorState {
    address: string;
    ethBalance: string;
    daiBalance: string;
}

export class Actor {
    public address: string;
    public ethBalance: bigint;
    public daiBalance: bigint;

    constructor(name: string, initialEth: string, initialDai: string = "0") {
        // Use deterministic address based on name for simulation
        this.address = ethers.keccak256(ethers.toUtf8Bytes(name)).slice(0, 42);
        this.ethBalance = ethers.parseEther(initialEth);
        this.daiBalance = ethers.parseUnits(initialDai, 18);
    }

    getState(): ActorState {
        return {
            address: this.address,
            ethBalance: ethers.formatEther(this.ethBalance),
            daiBalance: ethers.formatUnits(this.daiBalance, 18),
        };
    }
}

export class Borrower extends Actor { }
export class Underwriter extends Actor { }
export class Guardian extends Actor { }
export class Oracle extends Actor { }

export class PriceOracleModel {
    private prices: Map<string, bigint> = new Map();

    setPrice(asset: string, price: bigint) {
        this.prices.set(asset, price);
    }

    getPrice(asset: string): bigint {
        return this.prices.get(asset) || 0n;
    }
}

export interface GhostBufferConfig {
    fillDuration: number;
    minimumBuffer: bigint;
    premium: bigint;
    triggerHF: number;
    targetHF: number;
}

export class GhostBufferModel {
    public totalCollateral: bigint = 0n;
    public totalPremium: bigint = 0n;
    public isActivated: boolean = false;
    public isKilled: boolean = false;
    public contributions: Map<string, bigint> = new Map();
    public premiumClaimed: Map<string, bigint> = new Map();
    public activationTime: number = 0;
    public activationDeadline: number;

    constructor(public config: GhostBufferConfig, public borrower: string, startTime: number) {
        this.totalPremium = config.premium;
        this.activationDeadline = startTime + config.fillDuration * 1000;
    }

    deposit(actor: Actor, amount: bigint, currentTime: number = Date.now()) {
        if (currentTime > this.activationDeadline) throw new Error("Funding period over");
        if (this.isActivated) throw new Error("Already activated");
        if (actor.ethBalance < amount) throw new Error("Insufficient ETH");

        actor.ethBalance -= amount;
        this.totalCollateral += amount;

        const current = this.contributions.get(actor.address) || 0n;
        this.contributions.set(actor.address, current + amount);

        console.log(`[EVENT:DEPOSIT] Actor ${actor.address.slice(0, 6)} deposited ${ethers.formatEther(amount)} ETH. Total Collateral: ${ethers.formatEther(this.totalCollateral)} ETH.`);

        if (this.totalCollateral >= this.config.minimumBuffer) {
            this.isActivated = true;
            this.activationTime = currentTime;
            console.log(`[EVENT:ACTIVATION] GhostBuffer activated for borrower ${this.borrower.slice(0, 6)}.`);
        }
    }

    kill(currentTime: number = Date.now()) {
        if (this.isActivated) throw new Error("Cannot kill activated buffer");
        if (currentTime <= this.activationDeadline) throw new Error("Funding period not yet over");
        this.isKilled = true;
        console.log(`[EVENT:KILL] GhostBuffer for borrower ${this.borrower.slice(0, 6)} killed (funding failed).`);
    }

    refund(actor: Actor) {
        if (!this.isKilled) throw new Error("Buffer not killed");
        const contribution = this.contributions.get(actor.address) || 0n;
        if (contribution > 0n) {
            actor.ethBalance += contribution;
            this.contributions.set(actor.address, 0n);
            console.log(`[EVENT:REFUND] Refunded ${ethers.formatEther(contribution)} ETH principal to ${actor.address.slice(0, 6)}.`);
        }
        // Borrower gets premium back
        if (actor.address === this.borrower) {
            actor.ethBalance += this.totalPremium;
            console.log(`[EVENT:REFUND] Refunded ${ethers.formatEther(this.totalPremium)} ETH premium to borrower.`);
            this.totalPremium = 0n;
        }
    }

    calculateEarnedPremium(actorAddress: string, currentTime: number, expiryTime: number): bigint {
        const contribution = this.contributions.get(actorAddress) || 0n;
        if (contribution === 0n || !this.isActivated) return 0n;

        if (this.totalCollateral === 0n) return 0n;
        const totalEarnable = (this.totalPremium * contribution) / this.totalCollateral;

        // Time-weighted calculation
        const duration = expiryTime - this.activationTime;
        const elapsed = Math.min(currentTime - this.activationTime, duration);

        if (duration <= 0) return totalEarnable;
        return (totalEarnable * BigInt(elapsed)) / BigInt(duration);
    }

    withdrawPrincipal(actor: Actor, isLiquidation: boolean) {
        const contribution = this.contributions.get(actor.address) || 0n;
        if (contribution === 0n) return;

        if (isLiquidation) {
            // Case C: Buffer is lost in liquidation
            this.contributions.set(actor.address, 0n);
        } else {
            // Case A/B: Principal returned
            actor.ethBalance += contribution;
            this.contributions.set(actor.address, 0n);
        }
    }

    claimPremium(actor: Actor, currentTime: number, expiryTime: number) {
        const earned = this.calculateEarnedPremium(actor.address, currentTime, expiryTime);
        const claimed = this.premiumClaimed.get(actor.address) || 0n;
        const toClaim = earned - claimed;

        if (toClaim > 0n) {
            actor.ethBalance += toClaim;
            this.premiumClaimed.set(actor.address, claimed + toClaim);
            console.log(`[EVENT:PREMIUM_CLAIM] Actor ${actor.address.slice(0, 6)} claimed ${ethers.formatEther(toClaim)} ETH premium.`);
        }
    }
}

export class InstantUnderwriterPoolModel extends Actor {
    public totalShares: bigint = 0n;
    public sharesByActor: Map<string, bigint> = new Map();
    public fundingAllocated: bigint = 0n;

    constructor(name: string, initialLiquidity: string) {
        super(name, initialLiquidity);
    }

    stake(actor: Actor, amount: bigint) {
        if (actor.ethBalance < amount) throw new Error("Insufficient ETH");

        const currentAssets = this.ethBalance;
        let sharesToMint;
        if (this.totalShares === 0n) {
            sharesToMint = amount;
        } else {
            sharesToMint = (amount * this.totalShares) / currentAssets;
        }

        actor.ethBalance -= amount;
        this.ethBalance += amount;
        this.totalShares += sharesToMint;

        const currentShares = this.sharesByActor.get(actor.address) || 0n;
        this.sharesByActor.set(actor.address, currentShares + sharesToMint);
        console.log(`[POOL:STAKE] Actor ${actor.address.slice(0, 6)} staked ${ethers.formatEther(amount)} ETH. Pool Assets: ${ethers.formatEther(this.ethBalance)} ETH.`);
    }

    requestLiquidity(borrower: Borrower, collateral: bigint, premium: bigint, buffer: GhostBufferModel) {
        if (this.ethBalance < collateral) throw new Error("Insufficient pool liquidity");
        if (borrower.ethBalance < premium) throw new Error("Borrower cannot afford premium");

        // Take premium from borrower - pool keeps it (increases share value)
        borrower.ethBalance -= premium;
        this.ethBalance += premium;

        // Deploy collateral from pool to buffer
        this.ethBalance -= collateral;
        this.fundingAllocated += collateral;

        console.log(`[POOL:REQUEST] Borrower requested ${ethers.formatEther(collateral)} ETH. Premium: ${ethers.formatEther(premium)} ETH.`);
        buffer.deposit(this, collateral);
    }
}

export class LoanLifecycleModel {
    public state: LoanState = LoanState.OPENED;
    public ghostBuffer?: GhostBufferModel;
    public startTime: number = Date.now();
    public expiryTime: number = 0;

    // Vault State
    public collateral: bigint = 0n; // ETH
    public debt: bigint = 0n;       // DAI
    public liquidationRatio: number = 1.5; // 150%

    constructor(public borrower: Borrower, public vaultId: string) { }

    depositCollateral(amount: bigint) {
        if (this.borrower.ethBalance < amount) throw new Error("Insufficient ETH for collateral");
        this.borrower.ethBalance -= amount;
        this.collateral += amount;
        console.log(`[EVENT:VAULT_DEPOSIT] Borrower ${this.borrower.address.slice(0, 6)} deposited ${ethers.formatEther(amount)} ETH collateral.`);
    }

    borrow(amount: bigint) {
        this.debt += amount;
        this.borrower.daiBalance += amount;
        console.log(`[EVENT:VAULT_BORROW] Borrower ${this.borrower.address.slice(0, 6)} borrowed ${ethers.formatUnits(amount, 18)} DAI.`);
    }

    setVault(collateral: bigint, debt: bigint) {
        this.collateral = collateral;
        this.debt = debt;
    }

    calculateHF(price: bigint): number {
        if (this.debt === 0n) return 100;
        const collateralValue = this.collateral * price;
        const debtThreshold = (this.debt * BigInt(Math.floor(this.liquidationRatio * 100))) / 100n;
        // Divide by 1e18 to normalize the scaling from BigInt math
        return Number(collateralValue / debtThreshold) / 1e18;
    }

    configure(config: GhostBufferConfig, mode: "INSTANT" | "FOK" = "FOK") {
        this.ghostBuffer = new GhostBufferModel(config, this.borrower.address, this.startTime);

        if (mode === "FOK") {
            // Borrower pays premium upfront for FOK
            if (this.borrower.ethBalance < config.premium) throw new Error("Borrower cannot afford premium");
            this.borrower.ethBalance -= config.premium;
            this.state = LoanState.PENDING_FILL;
        } else {
            // Instant mode - configuration is handled by pool request
            this.state = LoanState.CONFIGURED;
        }
    }

    activate(currentTime: number = Date.now()) {
        if (!this.ghostBuffer?.isActivated) throw new Error("Buffer not yet filled");
        this.state = LoanState.ACTIVE;
        this.expiryTime = currentTime + 3600 * 1000;
    }

    checkTrigger(price: bigint) {
        if (this.state !== LoanState.ACTIVE) return;
        const hf = this.calculateHF(price);
        if (hf <= this.ghostBuffer!.config.triggerHF) {
            this.trigger();
        }
    }

    trigger() {
        this.state = LoanState.TRIGGERED;
        console.log(`[SIM] Triggered! HF fell below ${this.ghostBuffer!.config.triggerHF}. Injecting buffer...`);
        const amount = this.ghostBuffer!.totalCollateral;
        this.collateral += amount;
        // Do NOT reset totalCollateral to 0n here, as it's needed for premium logic pro-rata shares.
        // In a real system, the funds are moved, but the accounting basis remains.
        this.state = LoanState.ACTIVE;
        console.log(`[SIM] Buffer injected. New Collateral: ${ethers.formatEther(this.collateral)} ETH`);
    }

    kill(currentTime: number = Date.now()) {
        if (!this.ghostBuffer) return;
        this.ghostBuffer.kill(currentTime);
        this.state = LoanState.KILLED;
    }

    settle(outcome: "NO_LIQUIDATION" | "LIQUIDATION" | "FORECLOSURE", actors: Actor[]) {
        if (!this.ghostBuffer) return;

        console.log(`[SIM] Settling with outcome: ${outcome}`);

        if (outcome === "NO_LIQUIDATION") {
            this.state = LoanState.SETTLED;
            for (const actor of actors) {
                this.ghostBuffer.claimPremium(actor, this.expiryTime, this.expiryTime);
                this.ghostBuffer.withdrawPrincipal(actor, false);
            }
        } else if (outcome === "LIQUIDATION") {
            this.state = LoanState.SETTLED;
            // Liquidation occurred at some mid-point (simulated as expiry for simplicity or mid-way)
            const liquidationTime = this.expiryTime - 1800 * 1000;
            for (const actor of actors) {
                this.ghostBuffer.claimPremium(actor, liquidationTime, this.expiryTime);
                this.ghostBuffer.withdrawPrincipal(actor, true); // Lost principal
            }
            // Refund unearned premium to borrower
            const totalEarned = actors.reduce((sum, a) => sum + (this.ghostBuffer?.premiumClaimed.get(a.address) || 0n), 0n);
            const refund = this.ghostBuffer.totalPremium - totalEarned;
            this.borrower.ethBalance += refund;
        } else if (outcome === "FORECLOSURE") {
            this.state = LoanState.SETTLED;
            // Waterfall logic (Case B2)
            // Simulating a penalty recovery
            const penaltyAmount = ethers.parseEther("0.1"); // Synthetic penalty
            for (const actor of actors) {
                if (actor instanceof Underwriter || actor instanceof InstantUnderwriterPoolModel) {
                    const contribution = this.ghostBuffer.contributions.get(actor.address) || 0n;
                    const share = (penaltyAmount * contribution) / this.ghostBuffer.totalCollateral;
                    actor.ethBalance += contribution + share; // Principal + share of penalty
                }
            }
        }
    }
}
