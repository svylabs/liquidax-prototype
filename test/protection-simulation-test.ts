
import { expect } from "chai";
import { ethers, network } from "hardhat";
import { resetFork, setBalance } from "./helpers";
import {
    IERC20_ABI,
    IPROXY_ACTIONS_ABI,
    IPROXY_REGISTRY_ABI,
    IDS_PROXY_ABI,
    ICDP_MANAGER_ABI,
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

describe("ProtectionContract Simulation", function () {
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

    it("simulates price crashes and verifies protection", async () => {
        const [user, liquidax] = await ethers.getSigners();
        const userAddr = await user.getAddress();
        const liquidaxAddr = await liquidax.getAddress();

        await setBalance(userAddr, "100");
        await setBalance(liquidaxAddr, "100");

        const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, user);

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
        const lockEth = ethers.parseEther("10");
        const drawDai = ethers.parseEther("15000"); // Approx 1500 USD per ETH -> 15000 USD value, borrow 15000 -> 100% CR (Wait, price is ~2000-3000)

        // Check current price to set a reasonable borrow
        const PriceFactory = await ethers.getContractFactory("ProtectionContract");
        // Dummy deploy to check price
        const dummy = await PriceFactory.deploy(userAddr, MCD_VAT, MCD_SPOTTER, CDP_MANAGER, MCD_JOIN_ETH_A, WETH, cdpId, 200n);
        const rayPrice = await dummy.getCurrentPrice(ILK_ETH_A);
        const price = Number(rayPrice) / 1e27;
        console.log("Current ETH Price:", price);

        const borrowAmount = (lockEth * BigInt(Math.floor(price))) / 2n; // 200% CR
        console.log("Borrowing (200% CR):", ethers.formatEther(borrowAmount), "DAI");

        const lockDrawCalldata = proxyActions.interface.encodeFunctionData("lockETHAndDraw", [
            CDP_MANAGER, MCD_JUG, MCD_JOIN_ETH_A, MCD_JOIN_DAI, cdpId, borrowAmount
        ]);
        await (await proxy.execute(PROXY_ACTIONS, lockDrawCalldata, { value: lockEth, gasLimit: 8_000_000 })).wait();

        // 3. Liquidax deploys ProtectionContract
        const targetRatio = 180n; // Protect if drops below 180%
        const protectionContract = await PriceFactory.connect(liquidax).deploy(
            userAddr, MCD_VAT, MCD_SPOTTER, CDP_MANAGER, MCD_JOIN_ETH_A, WETH, cdpId, targetRatio
        );
        await protectionContract.waitForDeployment();
        const protAddr = await protectionContract.getAddress();

        // 4. User transfers Vault to ProtectionContract
        const giveCalldata = proxyActions.interface.encodeFunctionData("give", [CDP_MANAGER, cdpId, protAddr]);
        await (await proxy.execute(PROXY_ACTIONS, giveCalldata)).wait();

        // 5. User funds GhostBuffer
        const ghostBufferEth = ethers.parseEther("5");
        await (await protectionContract.connect(user).deposit(ethers.ZeroAddress, ghostBufferEth, { value: ghostBufferEth })).wait();

        const cdpManager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, user);
        const urn = await cdpManager.urns(cdpId);

        // Initial State Check
        let state = await getVatState(ILK_ETH_A, urn);
        let cr = (Number(state.ink) * price * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("Initial CR:", cr.toFixed(2), "%");

        // --- CRASH 1: -15% ---
        console.log("\n--- Simulating 15% crash ---");
        // In Maker, spot is price / mat. We want to drop the price by 15%.
        // We can simulate this by dropping the spot value in the Vat.

        const crash1Factor = 0.85;
        const newSpot1 = BigInt(Math.floor(Number(state.spot) * crash1Factor));

        // Slot discovery: slot 2, offset 2
        const ilkSlot = ethers.solidityPackedKeccak256(["bytes32", "uint256"], [ILK_ETH_A, 2n]);
        const spotSlot = "0x" + (BigInt(ilkSlot) + 2n).toString(16);

        await network.provider.send("hardhat_setStorageAt", [MCD_VAT, spotSlot, ethers.toBeHex(newSpot1, 32)]);

        // Check price again
        const price1 = Number(await protectionContract.getCurrentPrice(ILK_ETH_A)) / 1e27;
        console.log("New Price:", price1.toFixed(2));

        state = await getVatState(ILK_ETH_A, urn);
        cr = (Number(state.ink) * price1 * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("CR after crash:", cr.toFixed(2), "%");

        if (cr < Number(targetRatio)) {
            console.log("Triggering protection...");
            await (await protectionContract.connect(liquidax).protect()).wait();
        }

        state = await getVatState(ILK_ETH_A, urn);
        cr = (Number(state.ink) * price1 * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("CR after protection:", cr.toFixed(2), "%");

        let buffer = await protectionContract.ghostBuffers(ethers.ZeroAddress);
        console.log("GhostBuffer Used:", ethers.formatEther(buffer.totalUsed), "ETH");
        expect(buffer.totalUsed).to.be.gt(0n);
        expect(buffer.usageCount).to.equal(1n);

        // --- CRASH 2: Another -10% ---
        console.log("\n--- Simulating another 10% crash ---");
        const newSpot2 = BigInt(Math.floor(Number(newSpot1) * 0.9)); // 10% from previous
        await network.provider.send("hardhat_setStorageAt", [MCD_VAT, spotSlot, ethers.toBeHex(newSpot2, 32)]);

        const price2 = Number(await protectionContract.getCurrentPrice(ILK_ETH_A)) / 1e27;
        state = await getVatState(ILK_ETH_A, urn);
        cr = (Number(state.ink) * price2 * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("CR after second crash:", cr.toFixed(2), "%");

        await (await protectionContract.connect(liquidax).protect()).wait();

        state = await getVatState(ILK_ETH_A, urn);
        cr = (Number(state.ink) * price2 * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("CR after second protection:", cr.toFixed(2), "%");

        buffer = await protectionContract.ghostBuffers(ethers.ZeroAddress);
        console.log("GhostBuffer Total Used:", ethers.formatEther(buffer.totalUsed), "ETH");
        expect(buffer.usageCount).to.equal(2n);

        // --- CRASH 3: Another -15% ---
        console.log("\n--- Simulating another 15% crash ---");
        const newSpot3 = BigInt(Math.floor(Number(newSpot2) * 0.85));
        await network.provider.send("hardhat_setStorageAt", [MCD_VAT, spotSlot, ethers.toBeHex(newSpot3, 32)]);

        const price3 = Number(await protectionContract.getCurrentPrice(ILK_ETH_A)) / 1e27;
        state = await getVatState(ILK_ETH_A, urn);
        cr = (Number(state.ink) * price3 * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("CR after third crash:", cr.toFixed(2), "%");

        await (await protectionContract.connect(liquidax).protect()).wait();

        state = await getVatState(ILK_ETH_A, urn);
        cr = (Number(state.ink) * price3 * 100) / (Number(state.art) * (Number(state.rate) / 1e27));
        console.log("CR after third protection:", cr.toFixed(2), "%");

        buffer = await protectionContract.ghostBuffers(ethers.ZeroAddress);
        console.log("GhostBuffer Total Used:", ethers.formatEther(buffer.totalUsed), "ETH");
        expect(buffer.usageCount).to.equal(3n);
    });
});
