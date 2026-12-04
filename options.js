// Ad Shield v2 — options page
const LIST_META = [
  { id: "ads", name: "Ads", desc: "Banner, video and text ads — 57 rules", count: 57 },
  { id: "trackers", name: "Trackers", desc: "Analytics, fingerprinting and data brokers — 21 rules", count: 21 },
  { id: "social", name: "Social widgets", desc: "Share buttons and social embeds — 7 rules", count: 7 },
  { id: "popups", name: "Pop-up networks", desc: "Pop-up and redirect ad networks — 8 rules", count: 8 },
  { id: "privacy", name: "Tracking protection", desc: "Strips tracking parameters (utm_, fbclid, gclid…) from links and sends Do Not Track — 16 rules", count: 16 },
  { id: "videoAds", name: "YouTube & Facebook ads", desc: "Skips YouTube video ads and hides Facebook Sponsored posts", count: null },
  { id: "cookieNotices", name: "Block cookie notices", desc: "Hides cookie and consent banners", count: null },
];

let state = null;

function msg(type, extra) {
  return new Promise((resolve) => chrome.runtime.sendMessage({ type, ...extra }, resolve));
}
function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.style.display = "block";
  setTimeout(() => { t.style.display = "none"; }, 2500);
}
function mk(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}
function emptyBox(container, text) {
  container.replaceChildren(mk("div", "empty", text));
}

async function load() {
  document.getElementById("optVersion").textContent = "v" + chrome.runtime.getManifest().version;
  state = await msg("getOptions");
  renderLists();
  renderSites();
  renderCustom();
  renderStats();
  renderLog();
}

function renderLists() {
  const host = document.getElementById("lists");
  host.replaceChildren();
  LIST_META.forEach((l) => {
    const row = mk("div", "row");
    const left = mk("div");
    left.appendChild(mk("b", null, l.name));
    left.appendChild(mk("small", null, l.desc));
    const label = mk("label", "switch");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.list = l.id;
    input.checked = state.lists[l.id] !== false;
    input.addEventListener("change", async () => {
      await msg("setList", { list: input.dataset.list, on: input.checked });
      state.lists[input.dataset.list] = input.checked;
      toast(input.checked ? "List turned on" : "List turned off");
    });
    label.appendChild(input);
    label.appendChild(mk("span", "slider"));
    row.appendChild(left);
    row.appendChild(label);
    host.appendChild(row);
  });
}

function siteCheck(h, k, checked) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.dataset.host = h;
  input.dataset.key = k;
  input.checked = checked;
  input.addEventListener("change", async () => {
    await msg("setSite", { host: input.dataset.host, patch: { [input.dataset.key]: input.checked }, reload: false });
    state.siteSettings[input.dataset.host][input.dataset.key] = input.checked;
    load();
  });
  return input;
}

function renderSites() {
  const host = document.getElementById("sites");
  const hosts = Object.keys(state.siteSettings || {});
  if (!hosts.length) {
    emptyBox(host, "No per-site rules yet. Use the popup on any site to set its own blocking, or block an element and it will appear here.");
    return;
  }
  const table = document.createElement("table");
  const head = document.createElement("tr");
  ["Site", "Ads", "Trackers", "Social", "Pop-ups", "Allowed", ""].forEach((h) => head.appendChild(mk("th", null, h)));
  table.appendChild(head);
  hosts.sort().forEach((h) => {
    const s = state.siteSettings[h];
    const tr = document.createElement("tr");
    tr.appendChild(mk("td", "site", h));
    ["ads", "trackers", "social", "popups"].forEach((k) => {
      const td = document.createElement("td");
      td.appendChild(siteCheck(h, k, s[k] !== false));
      tr.appendChild(td);
    });
    const tdAllowed = document.createElement("td");
    tdAllowed.appendChild(siteCheck(h, "allowed", !!s.allowed));
    tr.appendChild(tdAllowed);
    const tdBtn = document.createElement("td");
    const btn = mk("button", "mini danger", "Remove");
    btn.dataset.removeSite = h;
    btn.addEventListener("click", async () => {
      await msg("removeSite", { host: btn.dataset.removeSite });
      toast("Site rules removed");
      load();
    });
    tdBtn.appendChild(btn);
    tr.appendChild(tdBtn);
    table.appendChild(tr);
  });
  host.replaceChildren(table);
}

function renderCustom() {
  const dl = document.getElementById("domainList");
  const domains = state.customDomains || [];
  dl.replaceChildren();
  if (!domains.length) {
    emptyBox(dl, "No custom blocked domains yet.");
  } else {
    domains.forEach((d) => {
      const row = mk("div", "row");
      const left = mk("div");
      left.appendChild(mk("b", null, d));
      left.appendChild(mk("small", null, "Blocked on every site"));
      const btn = mk("button", "mini danger", "Remove");
      btn.dataset.delDomain = d;
      btn.addEventListener("click", async () => {
        state = await msg("removeCustomDomain", { domain: btn.dataset.delDomain });
        state = await msg("getOptions");
        renderCustom();
        toast("Domain removed");
      });
      row.appendChild(left);
      row.appendChild(btn);
      dl.appendChild(row);
    });
  }

  const sl = document.getElementById("selectorList");
  const sels = state.customCosmetic || [];
  sl.replaceChildren();
  if (!sels.length) {
    emptyBox(sl, 'No custom hidden elements yet. Use "Block an element" in the popup, or add one above.');
  } else {
    sels.forEach((c) => {
      const row = mk("div", "row");
      const left = mk("div");
      left.appendChild(mk("b", null, c.selector));
      left.appendChild(mk("small", null, "Hidden on " + (c.host === "*" ? "all sites" : c.host)));
      const btn = mk("button", "mini danger", "Remove");
      btn.dataset.delSel = c.selector;
      btn.dataset.delHost = c.host;
      btn.addEventListener("click", async () => {
        await msg("removeCustomCosmetic", { host: btn.dataset.delHost, selector: btn.dataset.delSel });
        state = await msg("getOptions");
        renderCustom();
        toast("Element rule removed");
      });
      row.appendChild(left);
      row.appendChild(btn);
      sl.appendChild(row);
    });
  }
}

function renderStats() {
  const stats = state.stats || { total: 0, bySite: {}, byDomain: {} };
  document.getElementById("statTotal").textContent = (stats.total || 0).toLocaleString();
  document.getElementById("statSites").textContent = Object.keys(state.siteSettings || {}).length;
  const top = Object.entries(stats.byDomain || {}).sort((a, b) => b[1] - a[1])[0];
  document.getElementById("statTop").textContent = top ? top[0] : "—";
}

function renderLog() {
  const host = document.getElementById("log");
  const log = state.recentBlocked || [];
  host.replaceChildren();
  if (!log.length) {
    emptyBox(host, "Nothing blocked yet — browse a site and blocked requests will show up here.");
    return;
  }
  log.forEach((e) => {
    const time = new Date(e.t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const row = document.createElement("div");
    row.appendChild(mk("span", "t", time));
    row.appendChild(mk("span", "d", e.domain || e.url));
    row.appendChild(mk("span", "c", e.category || ""));
    host.appendChild(row);
  });
}

document.getElementById("addDomain").addEventListener("click", async () => {
  const input = document.getElementById("domainInput");
  const res = await msg("addCustomDomain", { domain: input.value });
  if (res && res.ok) {
    state = await msg("getOptions");
    renderCustom();
    input.value = "";
    toast("Domain blocked");
  } else {
    toast((res && res.error) || "Could not add that domain");
  }
});

document.getElementById("addSelector").addEventListener("click", async () => {
  const host = document.getElementById("selHost").value;
  const selector = document.getElementById("selText").value;
  const res = await msg("addCustomCosmetic", { host, selector });
  if (res && res.ok) {
    state = await msg("getOptions");
    renderCustom();
    document.getElementById("selText").value = "";
    toast("Element will be hidden");
  } else {
    toast((res && res.error) || "Could not add that rule");
  }
});

document.getElementById("clearLog").addEventListener("click", async () => {
  await msg("clearLog");
  state = await msg("getOptions");
  renderLog();
});

document.getElementById("exportBtn").addEventListener("click", async () => {
  const data = await msg("getOptions");
  delete data.dynamicRuleIds;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ad-shield-settings.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById("importBtn").addEventListener("click", () => {
  document.getElementById("importFile").click();
});
document.getElementById("importFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  const res = await msg("importSettings", { json: text });
  if (res && res.ok) {
    toast("Settings imported");
    load();
  } else {
    toast((res && res.error) || "Import failed");
  }
  e.target.value = "";
});

document.getElementById("resetBtn").addEventListener("click", async () => {
  if (!confirm("Reset Ad Shield to its default settings? Your per-site rules and custom filters will be removed.")) return;
  await msg("resetAll");
  toast("Reset done");
  load();
});

load();
