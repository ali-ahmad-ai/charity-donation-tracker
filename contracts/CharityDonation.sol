// SPDX-License-Identifier: MIT
// Version 0.8.19 is pinned on purpose: newer compilers can produce the PUSH0
// opcode, which older Ganache versions reject with "invalid opcode".
pragma solidity 0.8.19;

/// @title Blockchain-Based Charity Donation Tracking System
/// @notice Records campaigns, donations and fund allocations. Records can be
///         added and read, but no function can edit or delete a donation.
/// @dev Semester prototype. Use only with test ETH on a local network.
contract CharityDonation {
    struct Campaign {
        uint256 id;
        string name;
        string description;
        uint256 goal;       // in wei
        uint256 raised;     // total donated, in wei
        uint256 allocated;  // total sent out, in wei
        uint256 createdAt;
        bool active;
    }

    struct Donation {
        uint256 id;
        uint256 campaignId;
        address donor;
        string donorName;
        string message;
        uint256 amount;     // in wei
        uint256 timestamp;
        bytes32 recordHash; // fingerprint of the fields above
    }

    struct Allocation {
        uint256 id;
        uint256 campaignId;
        address recipient;
        string purpose;
        uint256 amount;     // in wei
        uint256 timestamp;
    }

    address public immutable admin;

    // IDs start at 1, so the record with ID n is stored at index n - 1.
    Campaign[] private campaigns;
    Donation[] private donations;
    Allocation[] private allocations;

    event CampaignCreated(uint256 indexed campaignId, string name, uint256 goal);
    event CampaignUpdated(uint256 indexed campaignId, string name, uint256 goal);
    event CampaignStatusChanged(uint256 indexed campaignId, bool active);
    event DonationReceived(
        uint256 indexed donationId,
        uint256 indexed campaignId,
        address indexed donor,
        uint256 amount,
        bytes32 recordHash
    );
    event FundsAllocated(
        uint256 indexed allocationId,
        uint256 indexed campaignId,
        address indexed recipient,
        uint256 amount,
        string purpose
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only the admin can do this");
        _;
    }

    modifier campaignExists(uint256 campaignId) {
        require(campaignId > 0 && campaignId <= campaigns.length, "Campaign not found");
        _;
    }

    /// The account that deploys the contract becomes the administrator.
    constructor() {
        admin = msg.sender;
    }

    // ------------------------------------------------------------------
    // Administrator functions
    // ------------------------------------------------------------------

    function createCampaign(
        string calldata name,
        string calldata description,
        uint256 goal
    ) external onlyAdmin {
        require(bytes(name).length > 0, "Campaign name is required");
        require(goal > 0, "Goal must be greater than zero");

        uint256 id = campaigns.length + 1;
        campaigns.push(Campaign(id, name, description, goal, 0, 0, block.timestamp, true));
        emit CampaignCreated(id, name, goal);
    }

    function updateCampaign(
        uint256 campaignId,
        string calldata name,
        string calldata description,
        uint256 goal
    ) external onlyAdmin campaignExists(campaignId) {
        require(bytes(name).length > 0, "Campaign name is required");
        require(goal > 0, "Goal must be greater than zero");

        Campaign storage c = campaigns[campaignId - 1];
        c.name = name;
        c.description = description;
        c.goal = goal;
        emit CampaignUpdated(campaignId, name, goal);
    }

    function setCampaignActive(uint256 campaignId, bool active)
        external
        onlyAdmin
        campaignExists(campaignId)
    {
        campaigns[campaignId - 1].active = active;
        emit CampaignStatusChanged(campaignId, active);
    }

    /// @notice Sends part of a campaign's funds to a recipient and records why.
    function allocateFunds(
        uint256 campaignId,
        address payable recipient,
        uint256 amount,
        string calldata purpose
    ) external onlyAdmin campaignExists(campaignId) {
        require(recipient != address(0), "Recipient address is required");
        require(amount > 0, "Amount must be greater than zero");
        require(bytes(purpose).length > 0, "Purpose is required");

        Campaign storage c = campaigns[campaignId - 1];
        require(amount <= c.raised - c.allocated, "Not enough funds in this campaign");

        // Records are updated before the transfer to prevent re-entrancy.
        c.allocated += amount;
        uint256 id = allocations.length + 1;
        allocations.push(
            Allocation(id, campaignId, recipient, purpose, amount, block.timestamp)
        );
        emit FundsAllocated(id, campaignId, recipient, amount, purpose);

        (bool sent, ) = recipient.call{value: amount}("");
        require(sent, "Transfer failed");
    }

    // ------------------------------------------------------------------
    // Donor function
    // ------------------------------------------------------------------

    /// @notice Donates the test ETH sent with this call to a campaign.
    /// @param donorName Optional. It is public, so it may be left empty.
    function donate(
        uint256 campaignId,
        string calldata donorName,
        string calldata message
    ) external payable campaignExists(campaignId) {
        require(msg.value > 0, "Donation must be greater than zero");
        Campaign storage c = campaigns[campaignId - 1];
        require(c.active, "This campaign is closed");

        c.raised += msg.value;

        uint256 id = donations.length + 1;
        bytes32 recordHash = keccak256(
            abi.encode(
                id, campaignId, msg.sender, donorName, message, msg.value, block.timestamp
            )
        );
        donations.push(
            Donation(
                id, campaignId, msg.sender, donorName, message,
                msg.value, block.timestamp, recordHash
            )
        );
        emit DonationReceived(id, campaignId, msg.sender, msg.value, recordHash);
    }

    // ------------------------------------------------------------------
    // Public read functions
    // ------------------------------------------------------------------

    function getCampaigns() external view returns (Campaign[] memory) {
        return campaigns;
    }

    function getDonations() external view returns (Donation[] memory) {
        return donations;
    }

    function getAllocations() external view returns (Allocation[] memory) {
        return allocations;
    }

    function getDonation(uint256 donationId) external view returns (Donation memory) {
        require(donationId > 0 && donationId <= donations.length, "Donation not found");
        return donations[donationId - 1];
    }

    /// @notice True only if the donation exists and its fingerprint matches.
    function verifyDonation(uint256 donationId, bytes32 recordHash)
        external
        view
        returns (bool)
    {
        if (donationId == 0 || donationId > donations.length) return false;
        return donations[donationId - 1].recordHash == recordHash;
    }
}
