// Tells the website which functions and events the smart contract has.
// If you change CharityDonation.sol, update the matching line here.
const CAMPAIGN = "tuple(uint256 id, string name, string description, uint256 goal, uint256 raised, uint256 allocated, uint256 createdAt, bool active)";
const DONATION = "tuple(uint256 id, uint256 campaignId, address donor, string donorName, string message, uint256 amount, uint256 timestamp, bytes32 recordHash)";
const ALLOCATION = "tuple(uint256 id, uint256 campaignId, address recipient, string purpose, uint256 amount, uint256 timestamp)";

const CONTRACT_ABI = [
  "function admin() view returns (address)",
  "function createCampaign(string name, string description, uint256 goal)",
  "function updateCampaign(uint256 campaignId, string name, string description, uint256 goal)",
  "function setCampaignActive(uint256 campaignId, bool active)",
  "function allocateFunds(uint256 campaignId, address recipient, uint256 amount, string purpose)",
  "function donate(uint256 campaignId, string donorName, string message) payable",
  `function getCampaigns() view returns (${CAMPAIGN}[])`,
  `function getDonations() view returns (${DONATION}[])`,
  `function getAllocations() view returns (${ALLOCATION}[])`,
  `function getDonation(uint256 donationId) view returns (${DONATION})`,
  "function verifyDonation(uint256 donationId, bytes32 recordHash) view returns (bool)",
  "event DonationReceived(uint256 indexed donationId, uint256 indexed campaignId, address indexed donor, uint256 amount, bytes32 recordHash)",
];
