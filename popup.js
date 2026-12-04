// Ad Shield v2 popup
let currentHost = "";
let lastCount = -1;
let globalEnabled = true;

function hostOf(url) {
  try { return new URL(url).hostname; } catch (e) { return ""; }
}

function refresh() {
  chrome.runtime.sendMessage({ type: "getState", host: currentHost }, (res) => {
    if (!res) return;
    const countEl = document.getElementById("count");
    if (res.siteCount !== lastCount) {
      countEl.textContent = res.siteCount.toLocaleString();
      if (lastCount >= 0) {
        countEl.classList.remove("pop");
        void countEl.offsetWidth; // restart the animation
        countEl.classList.add("pop");
      }
      lastCount = res.siteCount;
    }
    globalEnabled = res.enabled !== false;
    document.getElementById("countLabel").textContent = globalEnabled
      ? "blocked on this site  •  " + res.total.toLocaleString() + " total"
      : "blocking is paused";
    // The big Ad Block button: green + glowing when on, grey + red OFF when off.
    const btn = document.getElementById("powerBtn");
    btn.classList.toggle("on", globalEnabled);
    btn.classList.toggle("off", !globalEnabled);
    document.getElementById("powerTitle").textContent = globalEnabled ? "Ad Block ON" : "Ad Block OFF";
    document.getElementById("powerSub").textContent = globalEnabled ? "Blocking ads on this site" : "Ads are allowed everywhere";
    document.getElementById("powerPill").textContent = globalEnabled ? "ON" : "OFF";
    const s = res.site;
    document.getElementById("tAds").checked = s.ads;
    document.getElementById("tTrackers").checked = s.trackers;
    document.getElementById("tSocial").checked = s.social;
    document.getElementById("tPopups").checked = s.popups;
    document.getElementById("tAllow").checked = s.allowed;
    ["Ads", "Trackers", "Social", "Popups"].forEach((k) => {
      document.getElementById("row" + k).classList.toggle("off", s.allowed || !globalEnabled);
    });
    const onLists = Object.entries(res.lists)
      .filter(([k, v]) => v && k !== "cookieNotices").length;
    document.getElementById("listsInfo").textContent =
      onLists + " filter lists on  •  v" + chrome.runtime.getManifest().version;
  });
}

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs && tabs[0];
  currentHost = tab ? hostOf(tab.url) : "";
  document.getElementById("site").textContent = currentHost || "No site open";
  refresh();
});

function bindToggle(id, patch) {
  document.getElementById(id).addEventListener("change", (e) => {
    if (!currentHost) return;
    chrome.runtime.sendMessage(
      { type: "setSite", host: currentHost, patch: patch(e.target.checked) },
      refresh);
  });
}
bindToggle("tAds", (v) => ({ ads: v }));
bindToggle("tTrackers", (v) => ({ trackers: v }));
bindToggle("tSocial", (v) => ({ social: v }));
bindToggle("tPopups", (v) => ({ popups: v }));
bindToggle("tAllow", (v) => ({ allowed: v }));

document.getElementById("powerBtn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "setGlobal", enabled: !globalEnabled }, refresh);
});
document.getElementById("pick").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "startPicker" }, () => window.close());
});
document.getElementById("settings").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
document.getElementById("reset").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "resetCount" }, refresh);
});
document.getElementById("reportBug").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("options.html") + "#bug-report" });
  window.close();
});

setInterval(refresh, 2000);
