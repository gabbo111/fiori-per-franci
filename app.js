"use strict";

// ===============================================================
// I FIORI DI FRANCI - app.js
// Personalizzazione: le immagini sono nella cartella "images".
// Le modifiche ai testi si fanno in "index.html".
// ===============================================================

const STORAGE_KEY = "fiori_franci_v1";
const DAY_MS = 24 * 60 * 60 * 1000;

// Totale: 5 rose e 6 tulipani (11 mesi insieme).
const flowerSequence = [
  "rosa", "tulipano", "rosa", "tulipano", "tulipano", "rosa",
  "tulipano", "rosa", "tulipano", "rosa", "tulipano"
];
const images = {
  rosa: "./images/rosa.png",
  tulipano: "./images/tulipano.png",
  fresh: "./images/mazzo.png",
  slight: "./images/mazzo_app1.png",
  wilted: "./images/mazzo_app2.png"
};

// Posizioni dei fiori nel vaso durante la fase di trascinamento.
// Se vuoi modificare la composizione: x = posizione orizzontale,
// bottom = altezza da terra, angle = inclinazione in gradi.
const positions = [
  { x: 43, bottom: 23, angle: -17 },
  { x: 58, bottom: 22, angle: 17 },
  { x: 52, bottom: 28, angle: 1 },
  { x: 31, bottom: 19, angle: -24 },
  { x: 70, bottom: 19, angle: 24 },
  { x: 41, bottom: 17, angle: -9 },
  { x: 59, bottom: 17, angle: 11 },
  { x: 24, bottom: 15, angle: -28 },
  { x: 76, bottom: 15, angle: 27 },
  { x: 49, bottom: 15, angle: -3 },
  { x: 65, bottom: 14, angle: 15 }
];

function initialState() {
  return { phase: "intro", placed: 0, lastWateredAt: null };
}
function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const saved = JSON.parse(raw);
    if (!saved || !["intro", "arrange", "home"].includes(saved.phase)) return initialState();
    return {
      phase: saved.phase,
      placed: Math.min(11, Math.max(0, Math.floor(Number(saved.placed) || 0))),
      lastWateredAt: Number.isFinite(Number(saved.lastWateredAt)) && Number(saved.lastWateredAt) > 0
        ? Number(saved.lastWateredAt) : null
    };
  } catch (_) {
    return initialState();
  }
}
let state = readState();
let activeScreen = null;
let lastBouquetSrc = null;
let drag = null;
let watering = false;
const byId = (id) => document.getElementById(id);
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (error) { console.warn("Non è stato possibile salvare i progressi.", error); }
}
function showScreen(id) {
  ["intro", "arrange", "home"].forEach((screen) => {
    const el = byId(screen);
    const isCurrent = screen === id;
    el.hidden = !isCurrent;
    el.classList.toggle("is-active", isCurrent);
  });
  activeScreen = id;
}

// ---------------- PRIMA APERTURA ----------------
byId("startBtn").addEventListener("click", () => {
  state.phase = "arrange";
  saveState();
  showScreen("arrange");
  renderArrange();
});

// ---------------- COMPOSIZIONE DEL MAZZO ----------------
function renderArrange() {
  const count = state.placed;
  byId("flowerCount").textContent = String(count);
  const placed = byId("placedFlowers");
  placed.replaceChildren();
  for (let i = 0; i < count; i++) {
    const img = document.createElement("img");
    const pos = positions[i];
    img.src = images[flowerSequence[i]];
    img.alt = "";
    img.className = "placed-flower";
    img.style.left = pos.x + "%";
    img.style.bottom = pos.bottom + "%";
    img.style.transform = `translateX(-50%) rotate(${pos.angle}deg)`;
    img.style.zIndex = String(10 + i);
    placed.appendChild(img);
  }
  const complete = count === flowerSequence.length;
  byId("flowerPicker").hidden = complete;
  byId("arrangeComplete").hidden = !complete;
  byId("dropHint").hidden = complete;
  if (!complete) {
    const flower = flowerSequence[count];
    const label = flower === "rosa" ? "Una rosa per te" : "Un tulipano per te";
    byId("currentFlower").src = images[flower];
    byId("currentFlower").alt = flower === "rosa" ? "Rosa rosa da trascinare" : "Tulipano rosa da trascinare";
    byId("currentFlowerLabel").textContent = label;
    byId("dragFlower").setAttribute("aria-label", label + ". Trascinalo nel vaso o premi Invio.");
  }
}
function addNextFlower() {
  if (state.phase !== "arrange" || state.placed >= flowerSequence.length) return;
  state.placed += 1;
  saveState();
  renderArrange();
}
byId("addFlowerBtn").addEventListener("click", addNextFlower);
byId("dragFlower").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); addNextFlower(); }
});

const dragElement = byId("dragFlower");
const bouquetArea = byId("bouquetArea");
function inDropArea(x, y) {
  const r = byId("dropTarget").getBoundingClientRect();
  // Una piccola tolleranza rende il trascinamento più semplice sul telefono.
  const tolerance = 22;
  return x >= r.left - tolerance && x <= r.right + tolerance &&
         y >= r.top - tolerance && y <= r.bottom + tolerance;
}
function moveGhost(x, y) {
  if (!drag) return;
  drag.ghost.style.left = (x - 55) + "px";
  drag.ghost.style.top = (y - 122) + "px";
  bouquetArea.classList.toggle("is-over", inDropArea(x, y));
}
function endDrag(success) {
  if (!drag) return;
  drag.ghost.remove();
  drag = null;
  bouquetArea.classList.remove("is-dragging", "is-over");
  if (success) addNextFlower();
}
dragElement.addEventListener("pointerdown", (ev) => {
  if (state.phase !== "arrange" || state.placed >= flowerSequence.length) return;
  if (ev.pointerType === "mouse" && ev.button !== 0) return;
  ev.preventDefault();
  const ghost = document.createElement("img");
  ghost.src = images[flowerSequence[state.placed]];
  ghost.alt = "";
  ghost.className = "drag-ghost";
  ghost.draggable = false;
  document.body.appendChild(ghost);
  drag = { pointerId: ev.pointerId, ghost };
  bouquetArea.classList.add("is-dragging");
  dragElement.setPointerCapture(ev.pointerId);
  moveGhost(ev.clientX, ev.clientY);
});
dragElement.addEventListener("pointermove", (ev) => {
  if (!drag || ev.pointerId !== drag.pointerId) return;
  ev.preventDefault();
  moveGhost(ev.clientX, ev.clientY);
});
dragElement.addEventListener("pointerup", (ev) => {
  if (!drag || ev.pointerId !== drag.pointerId) return;
  const success = inDropArea(ev.clientX, ev.clientY);
  endDrag(success);
});
dragElement.addEventListener("pointercancel", () => endDrag(false));
window.addEventListener("blur", () => endDrag(false));

byId("finishBtn").addEventListener("click", () => {
  if (state.placed < flowerSequence.length) return;
  state.phase = "home";
  // I fiori arrivano già annaffiati. La prima annaffiatura sarà
  // disponibile trascorse 24 ore da quando Franci riceve il mazzo.
  if (!state.lastWateredAt) state.lastWateredAt = Date.now();
  saveState();
  showScreen("home");
  renderHome();
});

// ---------------- ANNAFFIATURA OGNI 24 ORE ----------------
function elapsedSinceWatering() {
  if (!state.lastWateredAt) return Infinity;
  return Math.max(0, Date.now() - state.lastWateredAt);
}
function flowerCondition(elapsed) {
  if (elapsed < DAY_MS) return "fresh";
  if (elapsed < 2 * DAY_MS) return "slight";
  return "wilted";
}
function timeRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
function renderHome() {
  if (state.phase !== "home" || activeScreen !== "home") return;
  const elapsed = elapsedSinceWatering();
  const condition = flowerCondition(elapsed);
  const statusText = {
    fresh: ["I tuoi fiori stanno benissimo!", "Sono freschi e felici di stare con te. ♡"],
    slight: ["I tuoi fiori hanno un po' di sete", "Sono leggermente appassiti: un goccino d'acqua? 💧"],
    wilted: ["I tuoi fiori ti aspettano", "Sono un po' appassiti, ma basta annaffiarli per farli rifiorire. ♡"]
  };
  byId("dailyStatus").textContent = statusText[condition][0];
  byId("dailyDescription").textContent = statusText[condition][1];

  const img = byId("dailyBouquet");
  const newSrc = images[condition];
  if (newSrc !== lastBouquetSrc) {
    if (lastBouquetSrc) img.classList.add("is-changing");
    // Le immagini vengono pre-caricate, per ridurre il lampeggiamento.
    img.src = newSrc;
    lastBouquetSrc = newSrc;
    setTimeout(() => img.classList.remove("is-changing"), 280);
  }

  const canWater = elapsed >= DAY_MS && !watering;
  const btn = byId("waterBtn");
  btn.disabled = !canWater;
  btn.textContent = canWater ? "Annaffia i fiori 💧" : "Annaffiati per oggi ♡";
  byId("timerText").textContent = canWater
    ? "Puoi annaffiarli adesso!"
    : `Potrai annaffiarli tra ${timeRemaining(DAY_MS - elapsed)}`;
}
byId("waterBtn").addEventListener("click", () => {
  if (state.phase !== "home" || watering || elapsedSinceWatering() < DAY_MS) return;
  watering = true;
  state.lastWateredAt = Date.now();
  saveState();
  byId("wateringAnimation").classList.add("is-playing");
  renderHome();
  window.setTimeout(() => {
    byId("wateringAnimation").classList.remove("is-playing");
    watering = false;
    renderHome();
  }, 1700);
});

// ---------------- STRUMENTI DI PROVA (NON MOSTRATI A FRANCI) ----------------
const isTestMode = new URLSearchParams(window.location.search).get("test") === "1";
if (isTestMode) {
  byId("testingTools").hidden = false;
  function setFakeElapsed(hours) {
    if (state.phase !== "home") {
      alert("Prima completa il mazzo; poi potrai simulare il tempo.");
      return;
    }
    state.lastWateredAt = Date.now() - hours * 60 * 60 * 1000;
    saveState();
    renderHome();
  }
  byId("test24").addEventListener("click", () => setFakeElapsed(25));
  byId("test48").addEventListener("click", () => setFakeElapsed(49));
  byId("testFresh").addEventListener("click", () => setFakeElapsed(0));
  byId("testReset").addEventListener("click", () => {
    if (!confirm("Vuoi cancellare i progressi su questo dispositivo e ricominciare?")) return;
    state = initialState();
    saveState();
    lastBouquetSrc = null;
    showScreen("intro");
  });
}

// ---------------- AVVIO E AGGIORNAMENTO AUTOMATICO ----------------
Object.values(images).forEach((src) => { const im = new Image(); im.src = src; });
if (state.phase === "home" && !state.lastWateredAt) {
  state.lastWateredAt = Date.now();
  saveState();
}
showScreen(state.phase);
if (state.phase === "arrange") renderArrange();
if (state.phase === "home") renderHome();
window.setInterval(() => {
  if (state.phase === "home") renderHome();
}, 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.phase === "home") renderHome();
});
window.addEventListener("pageshow", () => { if (state.phase === "home") renderHome(); });
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY) return;
  state = readState();
  lastBouquetSrc = null;
  showScreen(state.phase);
  if (state.phase === "arrange") renderArrange();
  if (state.phase === "home") renderHome();
});

// Per installarla come app sul telefono occorre pubblicarla su HTTPS.
// In locale Live Server usa localhost e funziona anche il service worker.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => console.log("Modalità offline non disponibile:", err));
  });
}
