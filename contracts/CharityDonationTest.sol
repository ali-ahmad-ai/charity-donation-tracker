// SPDX-License-Identifier: MIT
pragma solidity 0.8.19;

import "./CharityDonation.sol";

/// Acts as an ordinary user who is not the administrator.
contract Outsider {
    function tryCreate(CharityDonation target) external returns (bool) {
        try target.createCampaign("Fake", "Fake", 1) {
            return true;
        } catch {
            return false;
        }
    }
}

/// @title Self-checking tests
/// @notice Deploy in Remix, then call runTests() with a value of 11 wei.
///         If any check fails, the transaction reverts and names the check.
contract CharityDonationTest {
    bool public passed;

    function runTests() external payable {
        require(msg.value == 11, "Send exactly 11 wei");
        CharityDonation c = new CharityDonation();
        address payable recipient = payable(address(0xBEEF));

        // 1. The deployer is the admin, and nobody else can create campaigns.
        require(c.admin() == address(this), "FAIL: admin");
        require(!new Outsider().tryCreate(c), "FAIL: outsider created campaign");

        // 2. Create and update a campaign.
        c.createCampaign("Food", "Meals", 100);
        c.updateCampaign(1, "Food Drive", "Meals", 200);
        require(c.getCampaigns()[0].goal == 200, "FAIL: update");

        // 3. A donation is recorded and can be verified.
        c.donate{value: 10}(1, "Test Donor", "Good luck");
        CharityDonation.Donation memory d = c.getDonation(1);
        require(d.amount == 10 && d.donor == address(this), "FAIL: donation");
        require(c.verifyDonation(1, d.recordHash), "FAIL: verify real");
        require(!c.verifyDonation(1, bytes32(uint256(1))), "FAIL: verify wrong hash");
        require(!c.verifyDonation(2, d.recordHash), "FAIL: verify missing id");

        // 4. The admin cannot allocate more than was raised.
        try c.allocateFunds(1, recipient, 11, "Too much") {
            revert("FAIL: over-allocation");
        } catch {}

        // 5. A valid allocation moves the funds and is recorded.
        uint256 beforeBalance = recipient.balance;
        c.allocateFunds(1, recipient, 4, "Rice bags");
        require(recipient.balance == beforeBalance + 4, "FAIL: transfer");
        require(c.getCampaigns()[0].allocated == 4, "FAIL: allocated total");
        require(c.getAllocations().length == 1, "FAIL: allocation record");

        // 6. A closed campaign refuses donations.
        c.setCampaignActive(1, false);
        try c.donate{value: 1}(1, "", "") {
            revert("FAIL: closed campaign accepted donation");
        } catch {}

        passed = true;
    }
}
