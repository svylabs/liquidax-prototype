import { ethers, network } from "hardhat";

async function main() {
    const mpcAddr = "0x41a6c42e4f6d77e461195bd448116fdea8b8989e"; 
    const urnAddr = "0x7e7a049821f1f675d3856bc23935474b41d47cba"; 
    const joinAddr = "0x2f0b23f53734252bda2277357e97e1517d6b042a";
    const vatAddr = "0x35D1b3F3D7966A1DFe207aa4514C12a259A0492B";

    console.log(`--- Diagnostics Start ---`);

    const vat = await ethers.getContractAt([
        "function wards(address) view external returns (uint256)",
        "function slip(bytes32 ilk, address urn, int256 rad) external",
        "function urns(bytes32 ilk, address urn) view external returns (uint256 ink, uint256 art)"
    ], vatAddr);

    const join = await ethers.getContractAt([
        "function join(address urn) payable external",
        "function ilk() external view returns (bytes32)",
        "function live() external view returns (uint256)"
    ], joinAddr);

    // Stage 1: join from EOA (Bob)
    const bobAddr = "0xd89115F2f40c6967654869ea7BCB730323F1455c";
    console.log(`Testing join from Bob (${bobAddr})`);
    await network.provider.request({ method: "hardhat_impersonateAccount", params: [bobAddr] });
    const bobSigner = await ethers.getSigner(bobAddr);
    await network.provider.send("hardhat_setBalance", [bobAddr, ethers.toQuantity(ethers.parseEther("10"))]);

    try {
        const tx = await join.connect(bobSigner).join(urnAddr, { value: ethers.parseEther("1"), gasLimit: 500000 });
        const rec = await tx.wait();
        console.log("EOA Join Success! Gas Used:", rec.gasUsed.toString());
    } catch (e: any) {
        console.log("EOA Join Failed.");
    }

    // Stage 2: slip from Join
    console.log(`Testing slip from Join (${joinAddr})`);
    await network.provider.request({ method: "hardhat_impersonateAccount", params: [joinAddr] });
    const joinSigner = await ethers.getSigner(joinAddr);
    await network.provider.send("hardhat_setBalance", [joinAddr, ethers.toQuantity(ethers.parseEther("1"))]);

    const ilk = await join.ilk();
    const rad = BigInt(ethers.parseEther("1")) * BigInt(1e27);

    try {
        const tx = await vat.connect(joinSigner).slip(ilk, urnAddr, rad);
        const rec = await tx.wait();
        console.log("vat.slip Success! Gas Used:", rec.gasUsed.toString());
    } catch (e: any) {
        console.log("vat.slip Failed.");
    }
}

main().catch(console.error);
