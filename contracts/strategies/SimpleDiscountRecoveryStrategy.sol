// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../interfaces/IRecoveryStrategy.sol";
import "../MakerProtectionContract.sol";
import "hardhat/console.sol";

/**
 * @title SimpleDiscountRecoveryStrategy
 * @dev A strategy that borrows back debt and takes collateral at a discount to satisfy underwriters.
 */
contract SimpleDiscountRecoveryStrategy is IRecoveryStrategy {
    function recover(
        address buffer, 
        uint256 collateralAvailable, 
        uint256 debtReclaimable, 
        uint256 collateralPrice,
        bytes calldata data
    ) external override returns (uint256 amountRecovered) {
        MakerProtectionContract mpc = MakerProtectionContract(payable(buffer));
        
        console.log("Strategy: Starting SimpleDiscount recovery for", buffer);
        console.log(" - Collateral Available:", collateralAvailable);
        console.log(" - Debt Reclaimable:", debtReclaimable);
        console.log(" - Collateral Price:", collateralPrice);

        uint256 totalDeficit = mpc.totalUsed();
        if (totalDeficit == 0) return 0;

        uint256 recoveredSoFar = 0;

        // 1. Borrow back debt (if repay model used)
        if (debtReclaimable > 0) {
            uint256 toBorrow = debtReclaimable > totalDeficit ? totalDeficit : debtReclaimable;
            console.log("Strategy: Borrowing back debt:", toBorrow);
            
            mpc.reclaimDebt(toBorrow);
            
            recoveredSoFar += toBorrow;
        }

        // 2. Take collateral at a discount if still have deficit
        if (recoveredSoFar < totalDeficit && collateralAvailable > 0) {
            uint256 remainingDeficit = totalDeficit - recoveredSoFar;
            
            // Calculate collateral needed at 10% discount
            // value = amount * price * 0.9
            // amount = value / (price * 0.9)
            uint256 discountFactor = 0.97 * 1e18; // 3% discount
            uint256 collateralNeeded = (remainingDeficit * 1e27 * 1e18) / (collateralPrice * discountFactor / 1e18);

            uint256 collateralToTake = collateralNeeded > collateralAvailable ? collateralAvailable : collateralNeeded;
            
            console.log("Strategy: Taking collateral at discount:", collateralToTake);
            
            mpc.reclaimCollateral(collateralToTake);
            
            // amountRecovered (in asset units)
            uint256 collateralValue = (collateralToTake * collateralPrice) / 1e27;
            recoveredSoFar += collateralValue;
        }

        console.log("Strategy: Total recovery value:", recoveredSoFar);
        return recoveredSoFar;
    }
}
