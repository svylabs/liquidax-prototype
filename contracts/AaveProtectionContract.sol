// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./interfaces/IAavePool.sol";

contract AaveProtectionContract {
    struct GhostBuffer {
        uint256 totalDeposited;
        uint256 totalUsed;
        uint256 usageCount;
    }

    IAavePool public immutable pool;
    address public immutable user;
    address public immutable collateralAsset;
    uint256 public immutable targetHF; // e.g. 1.2 * 1e18

    mapping(address => GhostBuffer) public ghostBuffers;

    event Protected(uint256 hfBefore, uint256 hfAfter, uint256 amountInjected);
    event BufferDeposited(address asset, uint256 amount);

    constructor(
        address _pool,
        address _user,
        address _collateralAsset,
        uint256 _targetHF
    ) {
        pool = IAavePool(_pool);
        user = _user;
        collateralAsset = _collateralAsset;
        targetHF = _targetHF;
    }

    function deposit(uint256 amount) external payable {
        if (collateralAsset == address(0)) {
            // This case might need a WETH wrapper if Aave only accepts WETH, 
            // but Aave V3 often has a WrappedTokenGateway. 
            // For simplicity, let's assume we deposit the collateralAsset directly.
            require(msg.value == amount, "Incorrect ETH amount");
        } else {
            require(msg.value == 0, "ETH sent for ERC20 deposit");
            IERC20(collateralAsset).transferFrom(msg.sender, address(this), amount);
        }
        ghostBuffers[collateralAsset].totalDeposited += amount;
        emit BufferDeposited(collateralAsset, amount);
    }

    function protect() external {
        (,,,,, uint256 currentHF) = pool.getUserAccountData(user);
        
        if (currentHF < targetHF) {
            // In Aave, calculating the exact amount to top up to reach a target HF is complex 
            // because it depends on the liquidation threshold of ALL collateral assets.
            // For this prototype, we'll use a heuristic or a fixed injection amount 
            // capped by the ghost buffer, similar to other implementations.
            
            // Heuristic: Inject enough to move HF significantly, but cap it.
            // Let's try to calculate a basic injection amount:
            // HF = (TotalCollateral * LT) / TotalDebt
            // To reach targetHF: targetHF = ((TotalCollateral + Injected) * LT) / TotalDebt
            // Injected = (targetHF * TotalDebt / LT) - TotalCollateral
            
            (uint256 totalCollateralBase, uint256 totalDebtBase,, uint256 currentLT,,) = pool.getUserAccountData(user);
            
            if (totalDebtBase == 0) return;

            // targetHF is in 1e18. currentLT is in bps (e.g. 8500 for 85%).
            // Aave's base currency units (base) are usually USD with 8 decimals, but it can vary.
            // However, HF calculation is internal to Aave.
            
            // targetHF = (CollateralValue * LT) / DebtValue
            // NeededCollateralValue = (targetHF * DebtValue) / LT
            
            // Note: currentLT is weighted average LT in bps. 
            // But if we inject 'collateralAsset', the LT might change if its LT is different from the average.
            // For simplicity, we'll assume the injection asset has the same or similar LT.
            
            uint256 neededCollateralBase = (targetHF * totalDebtBase) / currentLT / 1e14; // Adjusting for 1e18 targetHF and bps LT
            
            if (neededCollateralBase <= totalCollateralBase) return;
            
            uint256 baseToTopup = neededCollateralBase - totalCollateralBase;
            
            // We need to convert baseToTopup (USD?) to collateralAsset units.
            // Aave doesn't easily expose the price of a single asset in this call.
            // For the prototype, we can use a simpler approach: 
            // If HF < threshold, inject 1/5th of the buffer or similar.
            
            uint256 available = ghostBuffers[collateralAsset].totalDeposited - ghostBuffers[collateralAsset].totalUsed;
            if (available == 0) return;

            uint256 amountToTopup = available / 5; // Simple heuristic for prototype
            if (amountToTopup == 0) amountToTopup = available;

            // Approve and Supply
            IERC20(collateralAsset).approve(address(pool), amountToTopup);
            pool.supply(collateralAsset, amountToTopup, user, 0);

            ghostBuffers[collateralAsset].totalUsed += amountToTopup;
            ghostBuffers[collateralAsset].usageCount += 1;

            (,,,,, uint256 newHF) = pool.getUserAccountData(user);
            emit Protected(currentHF, newHF, amountToTopup);
        }
    }

    function getAccountData() external view returns (
        uint256 totalCollateralBase,
        uint256 totalDebtBase,
        uint256 healthFactor
    ) {
        (totalCollateralBase, totalDebtBase,,,, healthFactor) = pool.getUserAccountData(user);
    }

    receive() external payable {}
}
