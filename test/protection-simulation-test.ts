
import { expect } from "chai";
import { ethers, network } from "hardhat";
import { resetFork, setBalance } from "./helpers";
import {
    IERC20_ABI,
    IPROXY_ACTIONS_ABI,
    IPROXY_REGISTRY_ABI,
    IDS_PROXY_ABI,
    ICDP_MANAGER_ABI,
    IVAT_ABI,
    ISPOTTER_ABI,
} from "./abis";
import {
    CDP_MANAGER,
    DAI,
    ILK_ETH_A,
    MCD_JOIN_DAI,
    MCD_JOIN_ETH_A,
    MCD_JUG,
    MCD_VAT,
    MCD_SPOTTER,
    PROXY_ACTIONS,
    PROXY_REGISTRY,
    WETH,
} from "./addresses";

describe("ProtectionContract Simulation (Debt Repayment)", function () {
    beforeEach(async () => {
        await resetFork();
    });

    async function getVatState(ilk: string, urn: string) {
        const vat = await ethers.getContractAt([
            "function ilks(bytes32) external view returns (uint256, uint256, uint256, uint256, uint256)",
            "function urns(bytes32, address) external view returns (uint256, uint256)"
        ], MCD_VAT);
        const [Art, rate, spot, line, dust] = await vat.ilks(ilk);
        const [ink, art] = await vat.urns(ilk, urn);
        return { ink, art, rate, spot };
    }

    it("simulates price crashes and verifies DAI debt repayment", async () => {
        const [user, liquidax] = await ethers.getSigners();
        const userAddr = await user.getAddress();
        const liquidaxAddr = await liquidax.getAddress();

        await setBalance(userAddr, "100");
        await setBalance(liquidaxAddr, "100");

        const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, user);
        const daiToken = await ethers.getContractAt(IERC20_ABI, DAI, user);

        // 1. User Setup: Create DSProxy and Open Vault
        let proxyAddr = await registry.proxies(userAddr);
        if (proxyAddr === ethers.ZeroAddress) {
            await (await registry.build()).wait();
            proxyAddr = await registry.proxies(userAddr);
        }
        const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, user);
        const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, user);

        const openCalldata = proxyActions.interface.encodeFunctionData("open", [CDP_MANAGER, ILK_ETH_A, proxyAddr]);
        const cdpBytes32 = await proxy.execute.staticCall(PROXY_ACTIONS, openCalldata, { gasLimit: 8_000_000 });
        const cdpId = BigInt(cdpBytes32);
        await (await proxy.execute(PROXY_ACTIONS, openCalldata, { gasLimit: 8_000_000 })).wait();

        // 2. User borrows DAI
        const lockEth = ethers.parseEther("20");

        // 3. User borrows DAI
        const dummyPrice = ethers.parseUnits("2000", 27); // Dummy for calculation
        const price = Number(dummyPrice) / 1e27;
        const borrowAmount = (lockEth * BigInt(Math.floor(price))) / 2n; // 200% CR

        console.log("Current ETH Price:", price);
        console.log("Collateral Deposited:", ethers.formatEther(lockEth), "ETH");
        console.log("Borrowing (200% CR):", ethers.formatEther(borrowAmount), "DAI");

        const lockDrawCalldata = proxyActions.interface.encodeFunctionData("lockETHAndDraw", [
            CDP_MANAGER, MCD_JUG, MCD_JOIN_ETH_A, MCD_JOIN_DAI, cdpId, borrowAmount
        ]);
        await (await proxy.execute(PROXY_ACTIONS, lockDrawCalldata, { value: lockEth, gasLimit: 8_000_000n })).wait();

        // 4. Liquidax deploys MakerProtectionContract (which is its own GhostBuffer)
        const MakerFactory = await ethers.getContractFactory("MakerProtectionContract");
        const fillDuration = 3600;
        const minBuffer = ethers.parseEther("10000");
        const triggerHF = ethers.parseUnits("1.1", 18);
        const targetHF = ethers.parseUnits("1.2", 18);

        const protectionContract = await MakerFactory.connect(liquidax).deploy(
            userAddr,
            fillDuration,
            minBuffer,
            DAI,
            0, // FillOrKill
            MCD_VAT,
            MCD_SPOTTER,
            CDP_MANAGER,
            MCD_JOIN_DAI,
            cdpId,
            triggerHF,
            targetHF
        );
        await protectionContract.waitForDeployment();
        const protAddr = await protectionContract.getAddress();

        // 5. User transfers Vault to ProtectionContract
        const giveCalldata = proxyActions.interface.encodeFunctionData("give", [CDP_MANAGER, cdpId, protAddr]);
        await (await proxy.execute(PROXY_ACTIONS, giveCalldata)).wait();

        // 6. User funds the contract directly (since it is the buffer)
        console.log("\n--- Funding Buffer ---");
        console.log("Buffer target:", ethers.formatEther(minBuffer), "DAI");
        await daiToken.approve(protAddr, minBuffer);
        await (await (protectionContract as any).connect(user).deposit(minBuffer)).wait();

        const isActivated = await (protectionContract as any).isActivated();
        const totalBuffer = await (protectionContract as any).totalBuffer();
        console.log("Buffer total deposited:", ethers.formatEther(totalBuffer), "DAI");
        console.log("Buffer activated:", isActivated);
        expect(isActivated).to.be.true;

        const cdpManager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, user);
        const urn = await cdpManager.urns(cdpId);

        const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
        const spotter = await ethers.getContractAt(["function ilks(bytes32) view returns (address, uint256)"], MCD_SPOTTER);

        async function calculateHF() {
            const state = await getVatState(ILK_ETH_A, urn);
            const [, mat] = await (spotter as any).ilks(ILK_ETH_A);
            const currentPriceRay = BigInt(await (protectionContract as any).getCurrentPrice(ILK_ETH_A));

            const totalCollateralValueRAD = state.ink * currentPriceRay;
            const totalDebtValueRAD = state.art * state.rate;

            let hf = 0n;
            if (totalDebtValueRAD > 0n) {
                // HF = (totalCollateralValueRAD * 1e18) / (totalDebtValueRAD * mat / 1e27)
                // Re-arranging to avoid division by zero and maintain precision:
                // HF = (totalCollateralValueRAD * 1e18 * 1e27) / (totalDebtValueRAD * mat)
                hf = (totalCollateralValueRAD * BigInt(10) ** BigInt(18) * BigInt(10) ** BigInt(27)) / (totalDebtValueRAD * BigInt(mat));
            }
            const hfScaled = hf / BigInt(10) ** BigInt(14); // Scale to get a number like 1.5 (1.5 * 1e4)
            return Number(hfScaled) / 10000;
        }

        // Initial HF
        let hfValue = await calculateHF();
        console.log("Initial HF:", hfValue.toFixed(4));

        // --- CRASH: -35% ---
        console.log("\n--- Simulating 35% crash ---");
        const stateInitial = await getVatState(ILK_ETH_A, urn);
        const crashFactor = 0.65;
        const newSpot = BigInt(Math.floor(Number(stateInitial.spot) * crashFactor));

        const ilkSlot = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ILK_ETH_A, 2n]);
        const spotSlot = "0x" + (BigInt(ilkSlot) + 2n).toString(16);

        await network.provider.send("hardhat_setStorageAt", [MCD_VAT, spotSlot, ethers.toBeHex(newSpot, 32)]);

        hfValue = await calculateHF();
        console.log("HF after crash:", hfValue.toFixed(4));

        if (hfValue < 1.1) {
            console.log("Triggering protection...");
            await (await (protectionContract as any).connect(liquidax).protect()).wait();
        }

        const hfAfter = await calculateHF();
        console.log("HF after protection:", hfAfter.toFixed(4));

        const stateAfter = await getVatState(ILK_ETH_A, urn);
        console.log("Art after protection:", stateAfter.art.toString());

        expect(hfAfter).to.be.closeTo(1.2, 0.05, "Target HF should be around 1.2");
        expect(stateAfter.art).to.be.lt(stateInitial.art, "Debt should have decreased");

        const totalUsed = await (protectionContract as any).totalUsed();
        console.log("GhostBuffer DAI Used:", ethers.formatEther(totalUsed), "DAI");
        expect(totalUsed).to.be.gt(0n);
    });
});
