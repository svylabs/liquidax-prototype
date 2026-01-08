// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./interfaces/IVat.sol";
import "./interfaces/ISpotter.sol";

contract ProtectionContract {
    struct GhostBuffer {
        uint256 totalDeposited;
        uint256 totalUsed;
        uint256 usageCount;
    }

    IVat public immutable vat;
    ISpotter public immutable spotter;
    uint256 public immutable cdpId;
    address public immutable vaultOwner;

    mapping(address => GhostBuffer) public ghostBuffers;

    constructor(
        address _vaultOwner, 
        address _vat, 
        address _spotter,
        uint256 _cdpId
    ) {
        vaultOwner = _vaultOwner;
        vat = IVat(_vat);
        spotter = ISpotter(_spotter);
        cdpId = _cdpId;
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
}
