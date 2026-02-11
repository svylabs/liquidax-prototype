// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title GhostBuffer
 * @dev A liquidation protection buffer that can be funded by multiple underwriters.
 * Implements a "Fill or Kill" strategy where protection is only activated if 
 * a minimum buffer amount is reached within a specified duration.
 */
contract GhostBuffer is ReentrancyGuard {
    address public immutable borrower;
    uint256 public immutable fillDuration;
    uint256 public immutable minimumBuffer;
    uint256 public immutable activationDeadline;

    uint256 public totalPremium;
    uint256 public totalCollateral;
    uint256 public totalUsed;         // Track injections
    address public protector;          // The ProtectionContract authorized to spend
    bool public isActivated;

    mapping(address => uint256) public underwriterCollateral;
    mapping(address => uint256) public premiumClaimed;
    address[] public underwritersList;

    event Deposited(address indexed underwriter, uint256 amount);
    event Activated(uint256 totalCollateral);
    event Withdrawn(address indexed underwriter, uint256 amount);
    event PremiumIncreased(uint256 addition);
    event PremiumClaimed(address indexed underwriter, uint256 amount);

    constructor(
        address _borrower,
        uint256 _fillDuration,
        uint256 _minimumBuffer
    ) payable {
        require(_borrower != address(0), "Invalid borrower");
        require(_fillDuration > 0, "Duration must be > 0");
        require(_minimumBuffer > 0, "Min buffer must be > 0");

        borrower = _borrower;
        fillDuration = _fillDuration;
        minimumBuffer = _minimumBuffer;
        activationDeadline = block.timestamp + _fillDuration;
        totalPremium = msg.value;
    }

    /**
     * @dev Allows underwriters (including the borrower) to deposit collateral.
     * Automatically activates the buffer if the minimum requirement is met.
     */
    function deposit() external payable nonReentrant {
        require(block.timestamp <= activationDeadline, "Funding period over");
        require(!isActivated, "Already activated");
        require(msg.value > 0, "Amount must be > 0");

        if (underwriterCollateral[msg.sender] == 0) {
            underwritersList.push(msg.sender);
        }

        underwriterCollateral[msg.sender] += msg.value;
        totalCollateral += msg.value;

        emit Deposited(msg.sender, msg.value);

        if (totalCollateral >= minimumBuffer) {
            _activate();
        }
    }

    function _activate() internal {
        isActivated = true;
        emit Activated(totalCollateral);
    }

    /**
     * @dev Manual activation in case the minimum buffer was met but isActivated is false.
     */
    function activate() external {
        require(!isActivated, "Already activated");
        require(block.timestamp <= activationDeadline, "Funding period over");
        require(totalCollateral >= minimumBuffer, "Minimum buffer not met");
        _activate();
    }

    /**
     * @dev Allows contributors to withdraw their collateral if the buffer failed to activate.
     * This is the "Kill" part of "Fill or Kill".
     */
    function withdraw() external nonReentrant {
        require(!isActivated, "Cannot withdraw from activated buffer");
        require(block.timestamp > activationDeadline, "Funding period not yet over");
        
        uint256 amount = underwriterCollateral[msg.sender];
        require(amount > 0, "Nothing to withdraw");

        underwriterCollateral[msg.sender] = 0;
        totalCollateral -= amount;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Transfer failed");
        
        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @dev Allows the borrower to increase the premium to incentivize underwriters.
     */
    function increasePremium() external payable {
        require(msg.sender == borrower, "Only borrower can increase premium");
        totalPremium += msg.value;
        emit PremiumIncreased(msg.value);
    }

    /**
     * @dev Sets the authorized protection contract.
     */
    function setProtector(address _protector) external {
        require(msg.sender == borrower || msg.sender == protector, "Unauthorized");
        protector = _protector;
    }

    /**
     * @dev Allows the protector to spend the buffer for a rescue operation.
     */
    function spend(uint256 amount) external nonReentrant {
        require(msg.sender == protector, "Only protector");
        require(isActivated, "Not activated");
        require(totalCollateral - totalUsed >= amount, "Insufficient buffer");

        totalUsed += amount;
        (bool success, ) = payable(protector).call{value: amount}("");
        require(success, "Transfer failed");
    }

    /**
     * @dev Allows the protector to return capital to the buffer (Reclamation).
     */
    function reclaim() external payable {
        // Technically anyone can return funds, but we track it.
        totalUsed = (msg.value <= totalUsed) ? totalUsed - msg.value : 0;
    }

    /**
     * @dev Distributes the premium to underwriters.
     */
    function claimPremium() external nonReentrant {
        require(isActivated, "Buffer not activated");
        uint256 collateral = underwriterCollateral[msg.sender];
        require(collateral > 0, "No collateral contribution");

        uint256 totalShare = (totalPremium * collateral) / totalCollateral;
        uint256 toClaim = totalShare - premiumClaimed[msg.sender];

        require(toClaim > 0, "No premium to claim");

        premiumClaimed[msg.sender] += toClaim;
        (bool success, ) = payable(msg.sender).call{value: toClaim}("");
        require(success, "Transfer failed");

        emit PremiumClaimed(msg.sender, toClaim);
    }

    /**
     * @dev Allows the borrower to reclaim the premium if the buffer activation failed.
     */
    function withdrawPremium() external nonReentrant {
        require(msg.sender == borrower, "Only borrower");
        require(!isActivated, "Already activated");
        require(block.timestamp > activationDeadline, "Funding period not yet over");

        uint256 amount = totalPremium;
        totalPremium = 0;
        
        (bool success, ) = payable(borrower).call{value: amount}("");
        require(success, "Transfer failed");
    }

    /**
     * @dev Fallback to accept ETH.
     */
    receive() external payable {
        if (msg.sender == borrower) {
            totalPremium += msg.value;
            emit PremiumIncreased(msg.value);
        } else if (block.timestamp <= activationDeadline && !isActivated) {
            // Simplified deposit for ease of use via direct transfers
            if (underwriterCollateral[msg.sender] == 0) {
                underwritersList.push(msg.sender);
            }
            underwriterCollateral[msg.sender] += msg.value;
            totalCollateral += msg.value;
            emit Deposited(msg.sender, msg.value);
            if (totalCollateral >= minimumBuffer) {
                _activate();
            }
        } else {
            revert("Cannot deposit at this time");
        }
    }
}
