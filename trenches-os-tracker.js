// Trenches OS Tracker
// Injected into Axiom & BullX via MockApe/Ockybot Extension
// Supports both localhost (dev) and Vercel (production) deployments

let lastActivityTime = Date.now();
let lastPingTime = 0;
let seenTradeIds = new Set();
let isInitialized = false;

// ── Config ──────────────────────────────────────────────────
// Add your Vercel deployment URL here (no trailing slash)
const VERCEL_URL = "https://trenchware.vercel.app";
const ALL_TARGETS = [VERCEL_URL, "http://localhost:3000"];

// 1. Initialize seen trades on load so we don't duplicate past trades
chrome.storage.local.get(["trades"], (data) => {
  if (data.trades && Array.isArray(data.trades)) {
    data.trades.forEach(t => seenTradeIds.add(t.id));
  }
  isInitialized = true;
  console.log("[Trenches OS] Trade sync initialized. Seen:", seenTradeIds.size);
});

// Update activity timestamp on user interaction (throttled to 1/sec)
let activityThrottled = false;
const updateActivity = () => {
  if (activityThrottled) return;
  activityThrottled = true;
  lastActivityTime = Date.now();
  setTimeout(() => { activityThrottled = false; }, 1000);
};

document.addEventListener('mousemove', updateActivity, { passive: true });
document.addEventListener('keydown', updateActivity, { passive: true });
document.addEventListener('click', updateActivity, { passive: true });
document.addEventListener('scroll', updateActivity, { passive: true });

// ── Helper: POST to all configured targets ──────────────────
function postToAllTargets(path, payload) {
  ALL_TARGETS.forEach(baseUrl => {
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  });
}

// ── Helper: Write activity to chrome.storage for the bridge ──
function writeActivityToStorage(payload) {
  chrome.storage.local.set({ "trenches-activity": payload });
}

function writePendingTradesToStorage(newTrades) {
  // Read existing pending trades, append, and write back
  chrome.storage.local.get(["trenches-pending-trades"], (data) => {
    const existing = data["trenches-pending-trades"] || [];
    const combined = [...existing, ...newTrades];
    chrome.storage.local.set({ "trenches-pending-trades": combined });
  });
}

// 2. Telemetry Ping & Trade Sync
setInterval(() => {
  const now = Date.now();
  
  // PING TELEMETRY (Every 5 seconds if active)
  if (now - lastActivityTime < 60000) {
    if (now - lastPingTime >= 5000) {
      lastPingTime = now;
      const payload = {
        status: 'ACTIVE_TRENCHING',
        url: window.location.href,
        hostname: window.location.hostname,
        timestamp: now
      };
      
      // Send to all targets (Vercel + localhost)
      postToAllTargets('/api/activity', payload);
      // Also write to chrome.storage for the bridge content script
      writeActivityToStorage(payload);
    }
  }



}, 5000);

console.log("[Trenches OS] Telemetry \u0026 Trade Tracker running (multi-target mode).");
