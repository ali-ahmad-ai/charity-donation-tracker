# Blockchain-Based Charity Donation Tracking System

A web app that records charity donations and fund allocations on a local Ethereum blockchain, so anyone with access to the network can check them.

**Domain:** Charity and Non-Profit Organizations
**Group members (Section A2):** Ali Ahmad, Shazil Asif

> Semester prototype. It uses test ETH on a local network, never real money.

## Problem

Donors often have no reliable way to check how their contributions were recorded and spent. In a normal database, an administrator could edit or delete records without anyone noticing. This project stores the important records in a smart contract, which has no function to edit or delete a donation.

## Objectives

- Keep transparent records of charity donations.
- Let donors view and verify their donation transactions.
- Make donation records difficult to alter without detection.
- Record how funds are allocated, for accountability.

## Features

| Feature | Where |
|---|---|
| Donor identified by MetaMask wallet, with an optional name | Top bar, donation form |
| Choose a campaign and send a test donation | Campaigns |
| Donations recorded by a Solidity smart contract | `contracts/CharityDonation.sol` |
| Donation history, with a "my donations" filter | Donation history |
| Verify a donation by its ID or transaction hash | Verify |
| Public list of fund allocations | Fund allocation |
| Create, edit, close and reopen campaigns, and allocate funds | Admin |

Only the account that deployed the contract can use the admin functions. The contract itself enforces this, not just the website.

## Technologies

Solidity 0.8.19, Remix IDE, Ganache, MetaMask, HTML, CSS, JavaScript and ethers.js 6.

## Project structure

```
contracts/
  CharityDonation.sol       Main smart contract
  CharityDonationTest.sol   Contract tests
frontend/
  index.html                Web page
  css/style.css             Styling
  js/config.js              Contract address and network settings
  js/abi.js                 List of contract functions used by the page
  js/app.js                 Website logic
screenshots/                Screenshots of the working project
```

## Dependencies

Install these on a computer:

1. [Google Chrome](https://www.google.com/chrome/) or Firefox
2. [MetaMask](https://metamask.io/) browser extension
3. [Ganache](https://archive.trufflesuite.com/ganache/) desktop app
4. [Python 3](https://www.python.org/) to serve the website, or the VS Code "Live Server" extension

Remix runs in the browser at <https://remix.ethereum.org>. The page loads ethers.js from the internet, so you need a connection.

## How to run

### 1. Start the blockchain

Open Ganache and choose **Quickstart**. It should show `HTTP://127.0.0.1:7545` and ten accounts with test ETH.

### 2. Connect MetaMask

1. In MetaMask, add a network manually:
   - Name: `Ganache Local`
   - RPC URL: `http://127.0.0.1:7545`
   - Chain ID: `1337`
   - Currency symbol: `ETH`
2. In Ganache, click the key icon beside the first account and copy its private key.
3. In MetaMask, import an account with that key. This will be the **admin**.
4. Repeat with the second Ganache account. This will be the **donor**.

Use a separate MetaMask profile for this. Never use these Ganache keys on a real network, and never paste the key of a real wallet anywhere.

### 3. Deploy the contract

1. Open Remix and add both files from `contracts/`.
2. In the compiler tab, choose version `0.8.19` and compile `CharityDonation.sol`.
3. In the deploy tab, choose **Injected Provider - MetaMask** as the environment.
4. Select the admin account in MetaMask, pick `CharityDonation`, click **Deploy** and confirm.
5. Copy the deployed contract's address.

### 4. Set the contract address

Open `frontend/js/config.js` and paste the address:

```js
contractAddress: "0xYourContractAddress",
```

### 5. Open the website

From the project folder, run:

```
python -m http.server 8000 --directory frontend
```

Then open <http://localhost:8000>. Opening `index.html` by double-clicking will not work, because MetaMask does not run on local files.

## Demonstration

1. Connect the admin account. On **Admin**, create a campaign.
2. Switch to the donor account in MetaMask. On **Campaigns**, donate 0.5 ETH.
3. Open **Donation history** to see the record and its transaction.
4. Click **Verify** to check the donation on the blockchain.
5. Switch back to the admin account and allocate 0.2 ETH to a third Ganache address.
6. Open **Fund allocation** to see the public record.

## Tests

`CharityDonationTest.sol` checks admin permissions, campaign creation and editing, donation recording, verification, allocation limits, transfers and closed campaigns.

1. In Remix, choose the **Remix VM** environment.
2. Compile and deploy `CharityDonationTest`.
3. Set **Value** to `11` wei and run `runTests`.
4. Call `passed`. It returns `true` when every check succeeds.

## Screenshots

<!-- Save your screenshots with these names in the screenshots folder. -->

| Campaigns | Donation history |
|---|---|
| ![Campaigns](screenshots/campaigns.png) | ![Donation history](screenshots/history.png) |

| Verification | Admin |
|---|---|
| ![Verification](screenshots/verify.png) | ![Admin](screenshots/admin.png) |

## Troubleshooting

| Problem | Fix |
|---|---|
| "No contract was found at the address" | Ganache was reset. Deploy again and update `config.js`. |
| "Could not read from http://127.0.0.1:7545" | Start Ganache. If you use its command line version, change the port in `config.js` to `8545`. |
| Chain ID error in MetaMask | Set the chain ID to `1337`. The network ID shown in Ganache, `5777`, is a different value. |
| Nonce error after restarting Ganache | Clear the account's activity data in MetaMask's advanced settings. |

## Limitations

- The blockchain runs on one computer, so it shows how the system works but is not decentralised.
- The contract proves that a donation was recorded and paid out to an address. It cannot prove how the recipient spent the money in the real world.
- Donor names and messages are public and permanent, so they are optional.
- One administrator controls all allocations. A real system could require several approvals.
