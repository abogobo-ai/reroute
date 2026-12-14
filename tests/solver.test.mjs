import assert from "node:assert";
import { DEPOT, COLLECTORS, SEED_PICKUPS } from "../src/data.js";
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

console.log(`OK — seed day: naive ${base.totalDistanceKm.toFixed(1)} km → optimised ${plan.totalDistanceKm.toFixed(1)} km (−${imp.pctSaved.toFixed(1)}%), ${plan.totalKg} kg diverted, routes: ${plan.routes.map((r) => `${r.collector.name} ${r.stops.length} stops/${r.loadKg}kg/${r.distanceKm.toFixed(1)}km`).join(" · ")}`);
