import { ethers } from "hardhat";

async function main() {
    const joinAddr = "0x2f0b23f53734252bda2277357e97e1517d6b042a";
    console.log(`Checking Join at ${joinAddr}`);

    const joinRaw = await ethers.getContractAt([
        "function vat() external view returns (address)",
        "function ilk() external view returns (bytes32)",
        "function cage() external view returns (uint256)",
        "function gem() external view returns (address)",
        "function join(address, uint256) external"
    ], joinAddr);

    try {
        console.log("Checking join(address, uint256) existence...");
        const coder = new ethers.Interface(["function join(address, uint256) external"]);
        const data = coder.encodeFunctionData("join", [ethers.ZeroAddress, 0]);
        const code = await ethers.provider.send("eth_call", [{
            to: joinAddr,
            data: data
        }]);
        console.log("join(address, uint256) call didn't revert!");
    } catch (e) {
        console.log("join(address, uint256) DOES NOT exist or reverted.");
    }

    try {
        const vat = await joinRaw.vat();
        console.log(`Vat: ${vat}`);
    } catch (e) { console.log("vat() failed"); }

    try {
        const ilk = await joinRaw.ilk();
        console.log(`Ilk: ${ethers.decodeBytes32String(ilk)} (${ilk})`);
    } catch (e) { console.log("ilk() failed"); }

    try {
        const gem = await joinRaw.gem();
        console.log(`Gem: ${gem}`);
    } catch (e) { console.log("gem() failed"); }
}

main().catch(console.error);
