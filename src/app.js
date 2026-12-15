import { DEPOT, COLLECTORS, MATERIALS, SEED_PICKUPS, busyDayPickups } from "./data.js";
import { formatRouteMessage, formatAllMessages } from "./export.js";
import { naivePlan, optimisePlan, impact } from "./solver.js";

const SCALE = 100; // px per km in the SVG viewBox
const COLORS = ["var(--r1)", "var(--r2)", "var(--r3)"];
const RAW = ["#3ddc84", "#ffb020", "#4cc3ff"];

let pickups = SEED_PICKUPS.map((p) => ({ ...p }));
let plan = null;
let mode = "none"; // none | naive | optimised
let nextId = 1000;

const $ = (s) => document.querySelector(s);
const map = $("#map");

const materialSelect = document.querySelector('select[name="material"]');
for (const m of MATERIALS) {
  const o = document.createElement("option");
  o.value = o.textContent = m;
  materialSelect.appendChild(o);
}

function svgEl(tag, attrs) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
const X = (km) => km * SCALE;
const Y = (km) => -km * SCALE;

function renderMap() {
  map.innerHTML = "";
  // 1 km grid
  for (let g = -5; g <= 5; g++) {
    map.appendChild(svgEl("line", { x1: X(g), y1: -560, x2: X(g), y2: 560, stroke: "#1b3527", "stroke-width": g === 0 ? 2 : 1 }));
    map.appendChild(svgEl("line", { x1: -560, y1: Y(g), x2: 560, y2: Y(g), stroke: "#1b3527", "stroke-width": g === 0 ? 2 : 1 }));
  }
  if (plan) {
    plan.routes.forEach((route, i) => {
      if (!route.stops.length) return;
      const pts = [DEPOT, ...route.stops, DEPOT].map((s) => `${X(s.x)},${Y(s.y)}`).join(" ");
      const line = svgEl("polyline", {
        points: pts, fill: "none", stroke: RAW[i % RAW.length],
        "stroke-width": 4, "stroke-linejoin": "round", opacity: 0.9, class: "route-line",
      });
      map.appendChild(line);
      // Draw-on animation: dash the full path length, then release it.
      requestAnimationFrame(() => {
        const len = line.getTotalLength();
        line.style.strokeDasharray = len;
        line.style.strokeDashoffset = len;
        line.getBoundingClientRect();
        line.style.transition = `stroke-dashoffset ${Math.min(1600, 500 + len)}ms ease ${i * 180}ms`;
        line.style.strokeDashoffset = "0";
      });
    });
  }
  // pickup dots sized by kg
  const routeIndexOf = new Map();
  if (plan) plan.routes.forEach((r, i) => r.stops.forEach((s) => routeIndexOf.set(s.id, i)));
  for (const p of pickups) {
    const i = routeIndexOf.get(p.id);
    const c = svgEl("circle", {
      cx: X(p.x), cy: Y(p.y), r: 7 + p.kg * 0.35,
      fill: i === undefined ? "#d7e8dd" : RAW[i % RAW.length],
      stroke: "#0c1a14", "stroke-width": 2,
    });
    const t = svgEl("title", {});
    t.textContent = `${p.name} — ${p.kg} kg ${p.material}`;
    c.appendChild(t);
    map.appendChild(c);
  }
  if (plan) plan.routes.forEach((r) => r.stops.forEach((s, k) => {
    const n = svgEl("text", { x: X(s.x), y: Y(s.y) + 6, "text-anchor": "middle",
      fill: "#0c1a14", "font-size": 17, "font-weight": 800, class: "stop-num" });
    n.textContent = k + 1;
    map.appendChild(n);
  }));
  // depot
  map.appendChild(svgEl("rect", { x: -14, y: -14, width: 28, height: 28, rx: 6, fill: "#ffffff", stroke: "#0c1a14", "stroke-width": 2 }));
  const label = svgEl("text", { x: 20, y: 6, fill: "#eaf5ee", "font-size": 22, "font-weight": 700 });
  label.textContent = DEPOT.name;
  map.appendChild(label);
}

function fmt(n, d = 1) { return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }

function renderStats() {
  const totalKg = pickups.reduce((s, p) => s + p.kg, 0);
  let cards;
  if (mode === "optimised" && plan) {
    const base = naivePlan(DEPOT, pickups, COLLECTORS);
    const imp = impact(plan, base);
    cards = [
      [`${fmt(plan.totalDistanceKm)} km`, `planned distance (unplanned: ${fmt(base.totalDistanceKm)} km)`],
      [`−${fmt(imp.pctSaved, 0)}%`, `distance saved vs unplanned dispatch`],
      [`${fmt(imp.divertedKg, 0)} kg`, `recyclables diverted from landfill today`],
      [`≈${fmt(imp.co2SavedKg + imp.co2eAvoidedKg, 0)} kg CO₂e`, `avoided today (estimate: routing + diversion)`],
    ];
  } else if (mode === "naive" && plan) {
    cards = [
      [`${fmt(plan.totalDistanceKm)} km`, `unplanned dispatch distance`],
      [`${pickups.length}`, `pickup requests today`],
      [`${fmt(totalKg, 0)} kg`, `recyclables waiting for pickup`],
      [`${COLLECTORS.length}`, `collectors on shift`],
    ];
  } else {
    cards = [
      [`${pickups.length}`, `pickup requests today`],
      [`${fmt(totalKg, 0)} kg`, `recyclables waiting for pickup`],
      [`${COLLECTORS.length}`, `collectors on shift`],
      [`${fmt(COLLECTORS.reduce((s, c) => s + c.capacityKg, 0), 0)} kg`, `total vehicle capacity`],
    ];
  }
  $("#stats").innerHTML = cards.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");
}

function renderRoutes() {
  const box = $("#routes");
  if (!plan) {
    box.innerHTML = `<p class="muted">Press <strong>Optimise routes</strong> to build today's plan.</p>`;
    return;
  }
  box.innerHTML = plan.routes.map((r, i) => `
    <div class="route">
      <h3><span class="dot" style="background:${RAW[i % RAW.length]}"></span>${r.collector.name} · ${r.collector.vehicle}</h3>
      <div class="meta">${r.stops.length} stops · ${fmt(r.loadKg, 0)} / ${r.collector.capacityKg} kg · ${fmt(r.distanceKm)} km</div>
      <ol>${r.stops.map((s) => `<li>${s.name} <span class="muted">(${s.kg} kg ${s.material})</span></li>`).join("") || "<li class='muted'>no stops</li>"}</ol>
      ${r.stops.length ? `<button class="ghost small wa-copy" data-route="${i}">Copy WhatsApp route sheet</button>` : ""}
    </div>`).join("") +
    (plan.routes.some((r) => r.stops.length) ? `<button class="ghost small wa-copy" data-route="all">Copy all route sheets</button> <span class="muted" id="wa-note"></span>` : "") +
    (plan.unassigned.length ? `<p class="muted">⚠ ${plan.unassigned.length} request(s) exceed today's fleet capacity and roll to tomorrow.</p>` : "");
}

function renderRequests() {
  $("#req-count").textContent = pickups.length;
  $("#requests").innerHTML = pickups.map((p) => `
    <li><span>${p.name} <span class="muted">· ${p.material}</span></span>
    <span class="kg">${p.kg} kg <button class="ghost" data-remove="${p.id}" title="Remove">✕</button></span></li>`).join("");
  document.querySelectorAll("[data-remove]").forEach((b) =>
    b.addEventListener("click", () => { pickups = pickups.filter((p) => p.id !== b.dataset.remove); plan = null; mode = "none"; render(); }));
}

function renderCompare() {
  const box = $("#compare");
  if (mode !== "optimised" || !plan) { box.hidden = true; box.innerHTML = ""; return; }
  const base = naivePlan(DEPOT, pickups, COLLECTORS);
  const imp = impact(plan, base);
  const maxKm = Math.max(base.totalDistanceKm, plan.totalDistanceKm, 1);
  const bar = (label, km, cls) => `
    <div class="cmp-row"><span>${label}</span>
      <div class="cmp-track"><div class="cmp-fill ${cls}" style="width:${(km / maxKm) * 100}%"></div></div>
      <b>${fmt(km)} km</b></div>`;
  box.hidden = false;
  box.innerHTML = `<h2>Before / after — same ${pickups.length} requests, same collectors</h2>
    ${bar("Unplanned dispatch", base.totalDistanceKm, "bad")}
    ${bar("ReRoute plan", plan.totalDistanceKm, "good")}
    <p class="muted">-${fmt(imp.kmSaved)} km (-${fmt(imp.pctSaved, 0)}%) · ~${fmt(imp.co2SavedKg)} kg CO2 not emitted by routing alone ·
    ${fmt(imp.divertedKg, 0)} kg diverted from landfill today. Estimates, for relative comparison.</p>`;
}

async function copyText(text, note) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t);
    t.select(); document.execCommand("copy"); t.remove(); }
  const el = $("#wa-note"); if (el) el.textContent = note;
}

function render() {
  const badge = $("#map-mode");
  badge.textContent = mode === "optimised" ? "optimised plan" : mode === "naive" ? "unplanned dispatch" : "not planned yet";
  badge.classList.toggle("good", mode === "optimised");
  renderMap(); renderStats(); renderCompare(); renderRoutes(); renderRequests();
  document.querySelectorAll(".wa-copy").forEach((b) => b.addEventListener("click", () =>
    copyText(b.dataset.route === "all" ? formatAllMessages(plan, DEPOT.name)
      : formatRouteMessage(plan.routes[Number(b.dataset.route)], DEPOT.name),
      "Copied - paste into the collector's WhatsApp chat.")));
}

$("#btn-optimise").addEventListener("click", () => { plan = optimisePlan(DEPOT, pickups, COLLECTORS); mode = "optimised"; render(); });
$("#btn-naive").addEventListener("click", () => { plan = naivePlan(DEPOT, pickups, COLLECTORS); mode = "naive"; render(); });
$("#btn-reset").addEventListener("click", () => { pickups = SEED_PICKUPS.map((p) => ({ ...p })); plan = null; mode = "none";
  $("#map-title").textContent = "Today's pickups - Kartasura, Sukoharjo"; render(); });
$("#btn-busy").addEventListener("click", () => { pickups = busyDayPickups(); plan = null; mode = "none";
  $("#map-title").textContent = "Busy day - 40 pickups after a clean-up drive"; render(); });

$("#add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  pickups.push({
    id: "p" + nextId++, name: String(f.get("name")),
    kg: Number(f.get("kg")), material: String(f.get("material")),
    x: Number(f.get("x")), y: Number(f.get("y")),
  });
  plan = null; mode = "none"; render();
});

map.addEventListener("click", (e) => {
  const rect = map.getBoundingClientRect();
  const kmX = ((e.clientX - rect.left) / rect.width) * 11.2 - 5.6;
  const kmY = 5.6 - ((e.clientY - rect.top) / rect.height) * 11.2;
  document.querySelector('input[name="x"]').value = kmX.toFixed(1);
  document.querySelector('input[name="y"]').value = kmY.toFixed(1);
  document.querySelector('input[name="name"]').focus();
});

render();
