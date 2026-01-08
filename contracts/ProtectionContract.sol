// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "hardhat/console.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";
import "./interfaces/ICdpManager.sol";
import "./interfaces/IJoin.sol";

contract ProtectionContract {
    struct GhostBuffer {
        uint256 totalDeposited;
        uint256 totalUsed;
        uint256 usageCount;
    }

    IVat public immutable vat;
    ISpotter public immutable spotter;
    ICdpManager public immutable cdpManager;
    IEthJoin public immutable mcdJoin;
    
    uint256 public immutable cdpId;
    address public immutable vaultOwner;
    uint256 public immutable targetCollateralRatio; // e.g. 200 for 200%

    mapping(address => GhostBuffer) public ghostBuffers;

    constructor(
        address _vaultOwner, 
        address _vat, 
        address _spotter,
        address _cdpManager,
        address _mcdJoin,
        uint256 _cdpId,
        uint256 _targetCollateralRatio
    ) {
        vaultOwner = _vaultOwner;
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpManager = ICdpManager(_cdpManager);
        mcdJoin = IEthJoin(_mcdJoin);
        cdpId = _cdpId;
        targetCollateralRatio = _targetCollateralRatio;
    }

    function deposit(address token, uint256 amount) external payable {
        if (token == address(0)) {
            require(msg.value == amount, "Incorrect ETH amount");
        } else {
            require(msg.value == 0, "ETH sent for ERC20 deposit");
            IERC20(token).transferFrom(msg.sender, address(this), amount);
        }
        ghostBuffers[token].totalDeposited += amount;
    }

    function protect() external {
        bytes32 ilk = cdpManager.ilks(cdpId);
        address urn = cdpManager.urns(cdpId);
        
        (uint256 ink, uint256 art) = vat.urns(ilk, urn);
        (, uint256 rate, , , ) = vat.ilks(ilk);
        
        uint256 currentPriceRay = getCurrentPrice(ilk); // RAY (10^27)
        
        // CR = (ink * price) / (art * rate)
        // Everything in ray for precision
        // ink is WAD (10^18), price is RAY (10^27)
        // art is WAD (10^18), rate is RAY (10^27)
        
        if (art == 0) return;

        uint256 totalCollateralValue = ink * currentPriceRay;
        uint256 totalDebtValue = art * rate;
        
        uint256 currentCR = (totalCollateralValue * 100) / totalDebtValue; // 100 for percentage

        if (currentCR < targetCollateralRatio) {
            // NeededValue = targetCR * debtValue / 100
            // ExtraValueNeeded = NeededValue - CurrentValue
            // ExtraCollateralNeeded = ExtraValueNeeded / price
            
            uint256 neededCollateralValue = (targetCollateralRatio * totalDebtValue) / 100;
            uint256 valueToTopup = neededCollateralValue - totalCollateralValue;
            uint256 ethToTopup = valueToTopup / currentPriceRay;

            // Cap at 1/3 of totalDeposited
            uint256 cap = ghostBuffers[address(0)].totalDeposited / 3;
            if (ethToTopup > cap) {
                ethToTopup = cap;
            }

            console.log("ethToTopup:", ethToTopup);
            console.log("Buffer available:", ghostBuffers[address(0)].totalDeposited - ghostBuffers[address(0)].totalUsed);

            if (ethToTopup > 0 && (ghostBuffers[address(0)].totalDeposited - ghostBuffers[address(0)].totalUsed) >= ethToTopup) {
                console.log("Joining...");
                // Join and Frob
                try mcdJoin.join{value: ethToTopup}(urn) {
                    console.log("Join successful");
                } catch Error(string memory reason) {
                    console.log("Join failed with reason:", reason);
                    revert(reason);
                } catch {
                    console.log("Join failed with no reason");
                    revert("Join failed");
                }
                
                console.log("Frobbing...");
                try cdpManager.frob(cdpId, int256(ethToTopup), 0) {
                    console.log("Frob successful");
                } catch {
                    console.log("Frob failed");
                    revert("Frob failed");
                }
                
                ghostBuffers[address(0)].totalUsed += ethToTopup;
                ghostBuffers[address(0)].usageCount += 1;
            }
        }
    }

    function getCurrentPrice(bytes32 ilk) public view returns (uint256) {
        (, , uint256 spot, , ) = vat.ilks(ilk);
        (, uint256 mat) = spotter.ilks(ilk);
        uint256 par = spotter.par();

        return (spot * mat) / par;
    }

    function getLiquidationPrice(bytes32 ilk) public view returns (uint256) {
        (, , uint256 spot, , ) = vat.ilks(ilk);
        return spot;
    }

    receive() external payable {}
}
