// Charity Donation Tracker: connects the web page to the smart contract.
// Reading uses the local blockchain directly. Writing goes through MetaMask.

const $ = (id) => document.getElementById(id);
const state = { reader: null, provider: null, account: null, admin: null, campaigns: [], donations: [], allocations: [], txHashes: {} };

// ---------- Small helpers ----------

// Builds an element. Text is set with textContent, so on-chain text typed by
// strangers can never run as HTML in this page.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const eth = (wei) => `${ethers.formatEther(wei)} ETH`;
const short = (text) => `${text.slice(0, 6)}…${text.slice(-4)}`;
const date = (seconds) => new Date(Number(seconds) * 1000).toLocaleString();
const same = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();
const campaignName = (id) => state.campaigns.find((c) => c.id === id)?.name ?? `#${id}`;

function notify(text, kind = "") {
  $("notice").textContent = text;
  $("notice").className = kind;
  $("notice").hidden = !text;
}

function readableError(error) {
  if (error.code === "ACTION_REJECTED" || error.code === 4001) return "You cancelled the request in MetaMask.";
  if (error.reason) return error.reason;
  if (error.code === "INSUFFICIENT_FUNDS") return "This wallet does not have enough test ETH.";
  if (error.code === "CALL_EXCEPTION") return "The smart contract rejected this transaction. Check the details and try again.";
  return error.shortMessage || error.message || "Something went wrong.";
}

function parseAmount(text) {
  let value;
  try {
    value = ethers.parseEther(text.trim());
  } catch {
    throw new Error("Enter the amount as a number, for example 0.5.");
  }
  if (value <= 0n) throw new Error("The amount must be greater than zero.");
  return value;
}

// ---------- Reading from the blockchain ----------

async function start() {
  if (!window.ethers) return notify("The ethers.js library did not load. Check your internet connection and refresh.", "bad");
  if (!ethers.isAddress(CONFIG.contractAddress)) {
    return notify("No contract address yet. Deploy the contract, then paste its address into frontend/js/config.js.", "bad");
  }
  const network = new ethers.Network(CONFIG.networkName, CONFIG.chainId);
  state.provider = new ethers.JsonRpcProvider(CONFIG.rpcUrl, network, { staticNetwork: network });
  try {
    const code = await state.provider.getCode(CONFIG.contractAddress);
    if (code === "0x") {
      return notify("No contract was found at the address in config.js. If Ganache was reset, deploy the contract again.", "bad");
    }
    state.reader = new ethers.Contract(CONFIG.contractAddress, CONTRACT_ABI, state.provider);
    state.admin = await state.reader.admin();
    await refresh();
  } catch (error) {
    console.error(error);
    notify(`Could not read from ${CONFIG.rpcUrl}. Make sure Ganache is running.`, "bad");
  }
}

async function refresh() {
  const [campaigns, donations, allocations, events] = await Promise.all([
    state.reader.getCampaigns(),
    state.reader.getDonations(),
    state.reader.getAllocations(),
    state.reader.queryFilter("DonationReceived", 0),
  ]);
  state.campaigns = [...campaigns];
  state.donations = [...donations];
  state.allocations = [...allocations];
  state.txHashes = Object.fromEntries(events.map((e) => [String(e.args.donationId), e.transactionHash]));
  render();
}

// ---------- Drawing the page ----------

function render() {
  const sum = (list, key) => list.reduce((total, item) => total + item[key], 0n);
  $("total-raised").textContent = eth(sum(state.campaigns, "raised"));
  $("total-allocated").textContent = eth(sum(state.campaigns, "allocated"));
  $("total-count").textContent = state.donations.length;
  renderCampaigns();
  renderDonations();
  renderAllocations();
  renderSelects();
  renderWallet();
}

function renderCampaigns() {
  const cards = state.campaigns.map((c) => {
    const percent = Number((c.raised * 100n) / c.goal);
    const card = el("article", { className: "campaign" },
      el("h3", { textContent: c.name }),
      el("p", { textContent: c.description }),
      el("progress", { max: 100, value: Math.min(percent, 100), ariaLabel: `${percent}% of goal` }),
      el("div", { className: "figures" },
        el("span", { textContent: `Raised ${eth(c.raised)} of ${eth(c.goal)} (${percent}%)` }),
        el("span", { textContent: `Allocated ${eth(c.allocated)}` })));
    if (!c.active) card.append(el("div", { className: "closed", textContent: "Closed to new donations" }));
    return card;
  });
  $("campaign-list").replaceChildren(...(cards.length ? cards : [el("p", { textContent: "No campaigns yet. The administrator can create one on the Admin page." })]));
}

function fillTable(id, rows, columns, emptyText) {
  $(id).replaceChildren(...(rows.length ? rows : [el("tr", {}, el("td", { colSpan: columns, textContent: emptyText }))]));
}

function renderDonations() {
  const mine = $("only-mine").checked;
  const list = state.donations.filter((d) => !mine || same(d.donor, state.account)).reverse();
  const rows = list.map((d) => {
    const hash = state.txHashes[String(d.id)] ?? "";
    const verify = el("button", { type: "button", className: "link", textContent: "Verify" });
    verify.onclick = () => {
      showTab("verify");
      $("verify-form").elements.query.value = String(d.id);
      $("verify-form").requestSubmit();
    };
    return el("tr", {},
      el("td", { textContent: d.id }),
      el("td", { textContent: date(d.timestamp) }),
      el("td", {}, d.donorName || "Anonymous", el("br"), el("span", { className: "mono", title: d.donor, textContent: short(d.donor) })),
      el("td", { textContent: campaignName(d.campaignId) }),
      el("td", { textContent: eth(d.amount) }),
      el("td", { className: "mono", title: hash, textContent: hash && short(hash) }),
      el("td", {}, verify));
  });
  fillTable("donation-rows", rows, 7, mine ? "No donations from the connected wallet." : "No donations yet.");
}

function renderAllocations() {
  const rows = [...state.allocations].reverse().map((a) => el("tr", {},
    el("td", { textContent: a.id }),
    el("td", { textContent: date(a.timestamp) }),
    el("td", { textContent: campaignName(a.campaignId) }),
    el("td", { textContent: a.purpose }),
    el("td", { className: "mono", title: a.recipient, textContent: short(a.recipient) }),
    el("td", { textContent: eth(a.amount) })));
  fillTable("allocation-rows", rows, 6, "No funds have been allocated yet.");
}

function renderSelects() {
  const options = (list, label) => list.map((c) => el("option", { value: String(c.id), textContent: label(c) }));
  const fill = (select, items) => {
    const previous = select.value;
    select.replaceChildren(...items);
    if (items.some((o) => o.value === previous)) select.value = previous;
  };
  fill($("donate-form").elements.campaign, options(state.campaigns.filter((c) => c.active), (c) => c.name));
  fill($("allocate-form").elements.campaign, options(state.campaigns, (c) => `${c.name} (${eth(c.raised - c.allocated)} available)`));
  fill($("campaign-form").elements.target, [el("option", { value: "", textContent: "New campaign" }), ...options(state.campaigns, (c) => `Edit: ${c.name}`)]);
  loadCampaignIntoForm();
}

function loadCampaignIntoForm() {
  const form = $("campaign-form").elements;
  const c = state.campaigns.find((item) => String(item.id) === form.target.value);
  form.name.value = c?.name ?? "";
  form.description.value = c?.description ?? "";
  form.goal.value = c ? ethers.formatEther(c.goal) : "";
  $("toggle-active").hidden = !c;
  $("toggle-active").textContent = c?.active ? "Close campaign" : "Reopen campaign";
}

function renderWallet() {
  const isAdmin = same(state.account, state.admin);
  $("wallet-label").textContent = state.account ? `${short(state.account)}${isAdmin ? " (admin)" : ""}` : "Wallet not connected";
  $("connect").hidden = Boolean(state.account);
  $("admin-tools").hidden = !isAdmin;
  $("admin-locked").hidden = isAdmin;
}

function showTab(name) {
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  document.querySelectorAll("main section").forEach((s) => { s.hidden = s.id !== name; });
}

// ---------- MetaMask ----------

async function useCorrectNetwork() {
  const chainId = ethers.toQuantity(CONFIG.chainId);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (error) {
    if (error.code !== 4902 && error.data?.originalError?.code !== 4902) throw error;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId, chainName: CONFIG.networkName, rpcUrls: [CONFIG.rpcUrl], nativeCurrency: { name: "Test Ether", symbol: "ETH", decimals: 18 } }],
    });
  }
}

async function connect() {
  if (!window.ethereum) throw new Error("MetaMask was not found. Install the MetaMask browser extension and refresh.");
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  await useCorrectNetwork();
  state.account = accounts[0];
  renderWallet();
  renderDonations();
}

// Sends one transaction, waits until it is mined, then reloads all records.
async function send(successText, action) {
  if (!state.reader) throw new Error("The contract is not connected. Fix the setup problem first, then refresh.");
  if (!state.account) await connect();
  await useCorrectNetwork();
  const signer = await new ethers.BrowserProvider(window.ethereum).getSigner();
  notify("Confirm the transaction in MetaMask…");
  const tx = await action(state.reader.connect(signer));
  notify("Waiting for the transaction to be mined…");
  const receipt = await tx.wait();
  await refresh();
  notify(`${successText} Transaction: ${receipt.hash}`, "good");
}

// ---------- Verification ----------

async function verify(query) {
  if (!state.reader) throw new Error("The contract is not connected. Fix the setup problem first, then refresh.");
  let id;
  let expectedHash;
  let txHash;

  if (/^0x[0-9a-f]{64}$/i.test(query)) {
    // A transaction hash: find the donation event inside its receipt.
    const receipt = await state.provider.getTransactionReceipt(query);
    const event = (receipt?.logs ?? [])
      .filter((log) => same(log.address, CONFIG.contractAddress))
      .map((log) => state.reader.interface.parseLog(log))
      .find((log) => log?.name === "DonationReceived");
    if (!event) return showResult(null);
    id = event.args.donationId;
    expectedHash = event.args.recordHash;
    txHash = query;
  } else if (/^\d+$/.test(query)) {
    // A donation ID: compare the stored record with the event log.
    id = BigInt(query);
    const events = await state.reader.queryFilter("DonationReceived", 0);
    const event = events.find((e) => e.args.donationId === id);
    if (!event) return showResult(null);
    expectedHash = event.args.recordHash;
    txHash = event.transactionHash;
  } else {
    throw new Error("Enter a donation ID such as 1, or a full transaction hash.");
  }

  if (!(await state.reader.verifyDonation(id, expectedHash))) return showResult(null);
  showResult(await state.reader.getDonation(id), txHash);
}

function showResult(d, txHash) {
  if (!d) {
    $("verify-result").replaceChildren(el("div", { className: "result fail" }, el("h3", { textContent: "No matching donation record on the blockchain" })));
    return;
  }
  const fields = {
    "Donation ID": d.id, Campaign: campaignName(d.campaignId), Donor: d.donorName || "Anonymous", Wallet: d.donor,
    Amount: eth(d.amount), Date: date(d.timestamp), Message: d.message || "None", Transaction: txHash, "Record hash": d.recordHash,
  };
  const list = el("dl");
  for (const [name, value] of Object.entries(fields)) list.append(el("dt", { textContent: name }), el("dd", { textContent: value }));
  $("verify-result").replaceChildren(el("div", { className: "result" }, el("h3", { textContent: "Verified: this donation is on the blockchain" }), list));
}

// ---------- Buttons and forms ----------

// Runs an action with its button disabled and shows any error to the user.
async function run(button, action) {
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    console.error(error);
    notify(readableError(error), "bad");
  } finally {
    button.disabled = false;
  }
}

function onSubmit(id, action) {
  $(id).addEventListener("submit", (event) => {
    event.preventDefault();
    run(event.target.querySelector("button"), () => action(event.target.elements, event.target));
  });
}

$("tabs").addEventListener("click", (event) => event.target.dataset.tab && showTab(event.target.dataset.tab));
$("connect").addEventListener("click", (event) => run(event.target, connect));
$("only-mine").addEventListener("change", renderDonations);
$("campaign-form").elements.target.addEventListener("change", loadCampaignIntoForm);

onSubmit("donate-form", async (f, form) => {
  const value = parseAmount(f.amount.value);
  await send("Donation recorded.", (c) => c.donate(f.campaign.value, f.donor.value.trim(), f.message.value.trim(), { value }));
  form.reset();
});

onSubmit("campaign-form", async (f) => {
  const goal = parseAmount(f.goal.value);
  const details = [f.name.value.trim(), f.description.value.trim(), goal];
  await send("Campaign saved.", (c) => (f.target.value ? c.updateCampaign(f.target.value, ...details) : c.createCampaign(...details)));
});

onSubmit("allocate-form", async (f, form) => {
  const amount = parseAmount(f.amount.value);
  if (!ethers.isAddress(f.recipient.value.trim())) throw new Error("Enter a valid recipient address.");
  const c = state.campaigns.find((item) => String(item.id) === f.campaign.value);
  if (!c) throw new Error("Create a campaign first.");
  if (amount > c.raised - c.allocated) throw new Error(`Only ${eth(c.raised - c.allocated)} is available in this campaign.`);
  await send("Funds allocated.", (c) => c.allocateFunds(f.campaign.value, f.recipient.value.trim(), amount, f.purpose.value.trim()));
  form.reset();
});

onSubmit("verify-form", async (f) => {
  $("verify-result").replaceChildren();
  notify("");
  await verify(f.query.value.trim());
});

$("toggle-active").addEventListener("click", (event) => run(event.target, async () => {
  const id = $("campaign-form").elements.target.value;
  const c = state.campaigns.find((item) => String(item.id) === id);
  await send(c.active ? "Campaign closed." : "Campaign reopened.", (contract) => contract.setCampaignActive(id, !c.active));
}));

window.ethereum?.on?.("accountsChanged", (accounts) => {
  state.account = accounts[0] ?? null;
  renderWallet();
  renderDonations();
});

start();
