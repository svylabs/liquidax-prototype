import { ethers } from 'hardhat'; async function main() { const c = await ethers.provider.getCode('0xFaCBAd7F68D51631614E2C5516a88c767D68683e'); console.log('Bytecode length:', c.length); } main();
