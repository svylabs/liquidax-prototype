import { ethers } from "hardhat";

async function main() {
    const from = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
    const to = "0x6EbEAd7C5bc68c80d63B31fC815761aB3BeCd75A";
    const data = "0xb5eb7360000000000000000000000000c4bf01be4ef2398c7510cb40fbffcde42287f9c000000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000000000";

    console.log("Tracing call from", from, "to", to);

    try {
        const trace = await ethers.provider.send("debug_traceCall", [
            {
                from,
                to,
                data,
                gas: "0x4C4B40"
            },
            "latest",
            {
                tracer: "callTracer"
            }
        ]);

        console.log("Call Trace:");
        console.log(JSON.stringify(trace, null, 2));

    } catch (e: any) {
        console.error("Tracing failed:", e.message);
    }
}

main().catch(console.error);
