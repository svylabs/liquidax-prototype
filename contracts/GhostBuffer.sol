// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IUnderwriterPool.sol";
import "hardhat/console.sol";

interface IProtocolTreasuryForBuffer {
    function payoutBounty(address bot) external;
}

/**
 * @title GhostBuffer
 * @dev A liquidation protection buffer that can be funded by multiple underwriters.
 * Implements a "Fill or Kill" strategy where protection is only activated if 
 * a minimum buffer amount is reached within a specified duration.
 * Now supports ERC20 tokens for the buffer.
 */
contract GhostBuffer is ReentrancyGuard {
    enum FundingModel { FillOrKill, Instant }
    enum Mechanism { CollateralInjection, RepayDebt }
    enum Strategy { DynamicBand, OneShot }
    
    address public immutable borrower;
    uint256 public immutable fillDuration;
    uint256 public immutable protectionDuration;
    uint256 public immutable minimumBuffer;
    uint256 public immutable activationDeadline;
    IERC20 public immutable asset;
    FundingModel public immutable fundingModel;
    Mechanism public immutable mechanism;
    Strategy public immutable strategy;
    uint256 public protectionExpiry;
    address public activeStrategy;
    address public underwriterPool; // Primary pool for recovery

    uint256 public totalPremium; 
    uint256 public totalBuffer;
    bool public isActivated;
    uint256 public protocolFeeAmount; // ETH held for protocol fees
    bool public protocolFeePaid;
    address public protocolTreasury;

    mapping(address => uint256) internal underwriterBufferContribution;
    mapping(address => uint256) public premiumClaimed;
    address[] public underwritersList;
    uint256 public totalUsed;
    uint256 public targetAmount; // The intended buffer capacity

    modifier onlyActiveStrategy() {
        require(msg.sender == activeStrategy, "Only active strategy");
        _;
    }

    error BufferNotActivated();
    error InsufficientBuffer();

    event Deposited(address indexed underwriter, uint256 amount);
    event Activated(uint256 totalBuffer);
    event EmergencyExitTriggered(address indexed initiator, address indexed strategy);
    event Withdrawn(address indexed underwriter, uint256 amount);
    event PremiumIncreased(uint256 addition);
    event PremiumClaimed(address indexed underwriter, uint256 amount);
    event DebugPay(address indexed caller, address indexed treasury, uint256 amount, uint256 balance);

    event DebugLog(string message, uint256 value);
    event DebugLogAddr(string message, address value);
    event DebugLogBytes(string message, bytes data);


    constructor(
        address _borrower,
        address _underwriterPool,
        uint256 _fillDuration,
        uint256 _protectionDuration,
        uint256 _minimumBuffer,
        address _asset,
        FundingModel _fundingModel,
        Mechanism _mechanism,
        Strategy _strategy,
        address _protocolTreasury
    ) payable {
        require(_borrower != address(0), "Invalid borrower");
        require(_underwriterPool != address(0), "Invalid pool");
        require(_protocolTreasury != address(0), "Invalid treasury");
        
        borrower = _borrower;
        underwriterPool = _underwriterPool;
        fillDuration = _fillDuration;
        protectionDuration = _protectionDuration;
        minimumBuffer = _minimumBuffer;
        activationDeadline = block.timestamp + _fillDuration;
        asset = IERC20(_asset);
        fundingModel = _fundingModel;
        mechanism = _mechanism;
        strategy = _strategy;
        
        protocolTreasury = _protocolTreasury;
        targetAmount = _minimumBuffer;
    }

    /**
     * @dev Allows anyone to top up the protocol fee bucket.
     */
    function topupProtocolFee() external payable {
        protocolFeeAmount += msg.value;
    }

    /**
     * @dev Allows the treasury to collect the protocol fee.
     */
    function triggerBounty() internal {
        console.log("GhostBuffer: triggerBounty to", msg.sender);
        if (protocolTreasury != address(0)) {
            try IProtocolTreasuryForBuffer(protocolTreasury).payoutBounty(msg.sender) {
                console.log("GhostBuffer: bounty payout SUCCESS");
            } catch {
                console.log("GhostBuffer: bounty payout FAILED (caught)");
                emit DebugPay(address(this), protocolTreasury, 0, 0); 
            }
        }
    }

    /**
     * @dev Allows the protocol to withdraw collected ETH fees (legacy/manual).
     */
    function withdrawProtocolFees(address payable treasury) external {
        // Restricted to borrower or protocol admin in a real system
        require(msg.sender == borrower, "Only borrower"); 
        uint256 balance = protocolFeeAmount;
        protocolFeeAmount = 0;
        (bool success, ) = treasury.call{value: balance}("");
        require(success, "Fee transfer failed");
    }

    /**
     * @dev Allows underwriters (including the borrower) to deposit asset.
     * Automatically activates the buffer if the minimum requirement is met.
     */
    function deposit(uint256 amount) external nonReentrant {
        require(block.timestamp <= activationDeadline, "Funding period over");
        require(!isActivated, "Already activated");
        require(amount > 0, "Amount must be > 0");

        asset.transferFrom(msg.sender, address(this), amount);

        if (underwriterBufferContribution[msg.sender] == 0) {
            underwritersList.push(msg.sender);
        }

        if (underwriterPool == address(0)) {
            underwriterPool = msg.sender;
        }

        underwriterBufferContribution[msg.sender] += amount;
        totalBuffer += amount;
        
        emit Deposited(msg.sender, amount);

        if (totalBuffer >= minimumBuffer || fundingModel == FundingModel.Instant) {
            _activate();
        }
    }

    function _activate() internal {
        isActivated = true;
        protectionExpiry = block.timestamp + protectionDuration;
        emit Activated(totalBuffer);
    }

    /**
     * @dev Manual activation in case the minimum buffer was met but isActivated is false.
     */
    function activate() external {
        require(!isActivated, "Already activated");
        require(block.timestamp <= activationDeadline, "Funding period over");
        require(totalBuffer >= minimumBuffer, "Minimum buffer not met");
        _activate();
    }

    function isExpired() public view returns (bool) {
        return isActivated && block.timestamp >= protectionExpiry;
    }

    /**
     * @dev Allows contributors to withdraw their asset if the buffer failed to activate.
     * This is the "Kill" part of "Fill or Kill".
     */
    function withdraw() external nonReentrant {
        require(!isActivated, "Cannot withdraw from activated buffer");
        require(block.timestamp > activationDeadline, "Funding period not yet over");
        
        uint256 amount = underwriterBufferContribution[msg.sender];
        require(amount > 0, "Nothing to withdraw");

        underwriterBufferContribution[msg.sender] = 0;
        totalBuffer -= amount;

        asset.transfer(msg.sender, amount);
        
        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @dev Allows the borrower to increase the premium (ETH) to incentivize underwriters.
     */
    function increasePremium() external payable {
        require(msg.sender == borrower, "Only borrower can increase premium");
        totalPremium += msg.value;
        emit PremiumIncreased(msg.value);
    }

    /**
     * @dev Distributes the premium to underwriters in proportion to their contribution.
     */
    function claimPremium() external nonReentrant {
        require(isActivated, "Buffer not activated");
        uint256 contribution = underwriterBufferContribution[msg.sender];
        require(contribution > 0, "No contribution");

        uint256 totalShare = (totalPremium * contribution) / totalBuffer;
        uint256 toClaim = totalShare - premiumClaimed[msg.sender];

        require(toClaim > 0, "No premium to claim");

        premiumClaimed[msg.sender] += toClaim;
        (bool success, ) = payable(msg.sender).call{value: toClaim}("");
        require(success, "Transfer failed");

        emit PremiumClaimed(msg.sender, toClaim);
    }

    /**
     * @dev Internal helper for derived protection contracts to pull assets.
     */
    function _pullFunds(uint256 amount) internal {
        if (!isActivated) revert BufferNotActivated();
        if (totalBuffer - totalUsed < amount) revert InsufficientBuffer();
        
        totalUsed += amount;
    }

    /**
     * @dev Allows authorized entities to spend buffer capital.
     */
    function spend(uint256 amount) external nonReentrant {
        // In the modular model, this would transfer to an external contract.
        // In this prototype's inheritance model, specialized logic is in the derived protect().
        // We preserve this for architecture compatibility.
        require(msg.sender == address(this), "Only self-authorized");
        _pullFunds(amount);
        asset.transfer(msg.sender, amount);
    }

    /**
     * @dev Allows underwriters to recover funds via a strategy defined by the underwriter pool.
     */
    function emergencyExit(bytes calldata data) external nonReentrant {
        require(isExpired(), "Protection not yet expired");
        
        address recoveryStrategy = IUnderwriterPool(underwriterPool).recourseStrategy();
        require(recoveryStrategy != address(0), "No recourse strategy defined by pool");
        
        emit EmergencyExitTriggered(msg.sender, recoveryStrategy);
        
        activeStrategy = recoveryStrategy;
        _handleEmergencyExit(recoveryStrategy, data);
        activeStrategy = address(0);
    }

    function _handleEmergencyExit(address recoveryStrategy, bytes calldata data) internal virtual {
        // To be implemented by derived contracts (e.g. MakerProtectionContract)
    }

    /**
     * @dev Allows authorized entities to return capital to the buffer.
     */
    function reclaim(uint256 amount) external payable {
        require(isActivated, "Buffer not activated");
        asset.transferFrom(msg.sender, address(this), amount);
        
        if (amount > totalUsed) {
            totalUsed = 0;
        } else {
            totalUsed -= amount;
        }
    }

    function getUnderwriterContribution(address underwriter) external view returns (uint256) {
        return underwriterBufferContribution[underwriter];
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
        }
        // Allow other sources (e.g. WETH withdrawal) to send ETH without increasing premium
    }
}
