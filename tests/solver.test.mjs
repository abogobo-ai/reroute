import assert from "node:assert";
import { DEPOT, COLLECTORS, SEED_PICKUPS, busyDayPickups } from "../src/data.js";
import { formatRouteMessage, formatAllMessages } from "../src/export.js";
import { naivePlan, optimisePlan, impact, routeLoad } from "../src/solver.js";

const plan = optimisePlan(DEPOT, SEED_PICKUPS, COLLECTORS);
const base = naivePlan(DEPOT, SEED_PICKUPS, COLLECTORS);

// Every pickup visited exactly once (fleet capacity covers the seed day).
const visited = plan.routes.flatMap((r) => r.stops.map((s) => s.id)).sort();
assert.deepStrictEqual(visited, SEED_PICKUPS.map((p) => p.id).sort(), "all pickups exactly once");
assert.strictEqual(plan.unassigned.length, 0, "nothing unassigned on seed day");

// Capacity respected per collector.
for (const r of plan.routes) {
  assert.ok(routeLoad(r.stops) <= r.collector.capacityKg, `capacity ${r.collector.name}`);
}

// Optimised beats unplanned by a real margin.
assert.ok(plan.totalDistanceKm < base.totalDistanceKm, "optimised shorter than naive");
const imp = impact(plan, base);
assert.ok(imp.pctSaved > 15, `saves >15% distance (got ${imp.pctSaved.toFixed(1)}%)`);

// Deterministic: same input, same plan.
const again = optimisePlan(DEPOT, SEED_PICKUPS, COLLECTORS);
assert.strictEqual(again.totalDistanceKm, plan.totalDistanceKm, "deterministic");

// Over-capacity day: excess rolls over instead of overloading a vehicle.
const heavy = SEED_PICKUPS.map((p) => ({ ...p, kg: 60 }));
const heavyPlan = optimisePlan(DEPOT, heavy, COLLECTORS);
for (const r of heavyPlan.routes) assert.ok(routeLoad(r.stops) <= r.collector.capacityKg, "heavy capacity");
assert.ok(heavyPlan.unassigned.length > 0, "overflow reported, not hidden");


// --- Edge cases (16 Dec polish) ---
// Empty day: no crash, zero distance, nothing unassigned.
const empty = optimisePlan(DEPOT, [], COLLECTORS);
assert.strictEqual(empty.totalDistanceKm, 0); assert.strictEqual(empty.unassigned.length, 0);
// Single pickup heavier than every vehicle: reported unassigned, never overloaded.
const whale = optimisePlan(DEPOT, [{ id: "w1", name: "Pabrik", x: 2, y: 2, kg: 500, material: "Metal cans" }], COLLECTORS);
assert.strictEqual(whale.unassigned.length, 1, "oversize single load rolls over");
for (const r of whale.routes) assert.ok(routeLoad(r.stops) <= r.collector.capacityKg);
// All pickups at the depot: zero-distance plan still assigns everything.
const atDepot = optimisePlan(DEPOT, SEED_PICKUPS.map((p) => ({ ...p, x: 0, y: 0 })), COLLECTORS);
assert.strictEqual(atDepot.totalDistanceKm, 0); assert.strictEqual(atDepot.unassigned.length, 0);
// Busy day: 40 requests, all served same day, big saving vs unplanned.
const busy = busyDayPickups();
assert.strictEqual(busy.length, 40);
const busyPlan = optimisePlan(DEPOT, busy, COLLECTORS);
const busyBase = naivePlan(DEPOT, busy, COLLECTORS);
assert.strictEqual(busyPlan.unassigned.length, 0, "busy day fully served");
assert.deepStrictEqual(busyPlan.routes.flatMap((r) => r.stops.map((s) => s.id)).sort(),
  busy.map((p) => p.id).sort(), "busy day every pickup exactly once");
for (const r of busyPlan.routes) assert.ok(routeLoad(r.stops) <= r.collector.capacityKg, "busy capacity");
assert.ok(impact(busyPlan, busyBase).pctSaved > 40, "busy day saves >40%");
// WhatsApp route sheet: ordered stops, running load, collector named.
const sheet = formatRouteMessage(busyPlan.routes.find((r) => r.stops.length), DEPOT.name);
assert.ok(sheet.includes("Rute jemputan") && sheet.includes("1. ") && sheet.includes("muatan:"), "WA sheet shape");
assert.ok(formatAllMessages(busyPlan, DEPOT.name).split("Rute jemputan").length - 1 >= 2, "WA all sheets");
console.log(`OK edge - busy day: naive ${busyBase.totalDistanceKm.toFixed(1)} km -> optimised ${busyPlan.totalDistanceKm.toFixed(1)} km (-${impact(busyPlan, busyBase).pctSaved.toFixed(1)}%), ${busyPlan.totalKg} kg, WA sheets OK`);

console.log(`OK — seed day: naive ${base.totalDistanceKm.toFixed(1)} km → optimised ${plan.totalDistanceKm.toFixed(1)} km (−${imp.pctSaved.toFixed(1)}%), ${plan.totalKg} kg diverted, routes: ${plan.routes.map((r) => `${r.collector.name} ${r.stops.length} stops/${r.loadKg}kg/${r.distanceKm.toFixed(1)}km`).join(" · ")}`);
