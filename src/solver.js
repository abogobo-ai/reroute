// ReRoute solver — capacitated pickup routing for community waste banks.
// Pure functions, no dependencies. Runs in the browser and in Node tests.
//
// Model: one depot (the waste bank), N pickup requests each with a location
// (x,y in km on a local grid), a load in kg and a material type. K collectors
// each with a vehicle capacity in kg. Every pickup is visited exactly once,
// no route exceeds capacity, every route starts and ends at the depot.
// Objective: minimise total distance travelled.
//
// Method: Clarke–Wright savings construction, then 2-opt improvement inside
// each route, then a relocate local search between routes. Deterministic:
// same input always yields the same plan, so demo numbers are reproducible.

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function routeDistance(depot, stops) {
  if (!stops.length) return 0;
  let d = dist(depot, stops[0]);
  for (let i = 1; i < stops.length; i++) d += dist(stops[i - 1], stops[i]);
  d += dist(stops[stops.length - 1], depot);
  return d;
}

export function routeLoad(stops) {
  return stops.reduce((s, p) => s + p.kg, 0);
}

// Naive baseline: collectors take pickups in request order, filling one
// vehicle before the next — what an unplanned WhatsApp-group dispatch does.
export function naivePlan(depot, pickups, collectors) {
  const routes = collectors.map((c) => ({ collector: c, stops: [] }));
  let idx = 0;
  for (const p of pickups) {
    while (idx < routes.length && routeLoad(routes[idx].stops) + p.kg > routes[idx].collector.capacityKg) idx++;
    if (idx >= routes.length) break;
    routes[idx].stops.push(p);
  }
  return summarise(depot, routes);
}

function twoOpt(depot, stops) {
  let best = stops.slice();
  let bestD = routeDistance(depot, best);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const cand = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1));
        const d = routeDistance(depot, cand);
        if (d < bestD - 1e-9) { best = cand; bestD = d; improved = true; }
      }
    }
  }
  return best;
}

export function optimisePlan(depot, pickups, collectors) {
  const maxCap = Math.max(...collectors.map((c) => c.capacityKg));
  // Clarke–Wright savings: merging two single-stop routes i,j saves
  // d(depot,i) + d(depot,j) - d(i,j).
  let routes = pickups.map((p) => [p]);
  const savings = [];
  for (let i = 0; i < pickups.length; i++) {
    for (let j = 0; j < pickups.length; j++) {
      if (i === j) continue;
      const s = dist(depot, pickups[i]) + dist(depot, pickups[j]) - dist(pickups[i], pickups[j]);
      savings.push({ i, j, s });
    }
  }
  savings.sort((a, b) => b.s - a.s);
  const routeOf = (p) => routes.findIndex((r) => r.includes(p));
  for (const { i, j } of savings) {
    const ri = routeOf(pickups[i]);
    const rj = routeOf(pickups[j]);
    if (ri === rj || ri < 0 || rj < 0) continue;
    const a = routes[ri], b = routes[rj];
    // Only merge at route ends (classic savings constraint).
    if (a[a.length - 1] !== pickups[i] || b[0] !== pickups[j]) continue;
    if (routeLoad(a) + routeLoad(b) > maxCap) continue;
    routes[ri] = a.concat(b);
    routes.splice(rj, 1);
  }
  // If savings left more routes than collectors, merge smallest feasible
  // pairs (respecting the largest capacity); leftovers stay unassigned only
  // when total load truly exceeds fleet capacity.
  while (routes.length > collectors.length) {
    let bestPair = null, bestCost = Infinity;
    for (let i = 0; i < routes.length; i++) {
      for (let j = 0; j < routes.length; j++) {
        if (i === j) continue;
        if (routeLoad(routes[i]) + routeLoad(routes[j]) > maxCap) continue;
        const merged = routes[i].concat(routes[j]);
        const cost = routeDistance(depot, merged) - routeDistance(depot, routes[i]) - routeDistance(depot, routes[j]);
        if (cost < bestCost) { bestCost = cost; bestPair = [i, j]; }
      }
    }
    if (!bestPair) break;
    const [i, j] = bestPair;
    routes[i] = routes[i].concat(routes[j]);
    routes.splice(j, 1);
  }
  routes = routes.map((r) => twoOpt(depot, r));
  // Relocate local search: move one stop to another route if it helps and
  // capacity allows. Bounded passes keep runtime trivial for demo sizes.
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    outer: for (let i = 0; i < routes.length; i++) {
      for (let k = 0; k < routes[i].length; k++) {
        const stop = routes[i][k];
        const without = routes[i].filter((_, t) => t !== k);
        const gain = routeDistance(depot, routes[i]) - routeDistance(depot, without);
        for (let j = 0; j < routes.length; j++) {
          if (j === i) continue;
          if (routeLoad(routes[j]) + stop.kg > maxCap) continue;
          for (let pos = 0; pos <= routes[j].length; pos++) {
            const cand = routes[j].slice(0, pos).concat([stop], routes[j].slice(pos));
            const cost = routeDistance(depot, cand) - routeDistance(depot, routes[j]);
            if (cost < gain - 1e-9) {
              routes[i] = twoOpt(depot, without);
              routes[j] = twoOpt(depot, cand);
              moved = true;
              break outer;
            }
          }
        }
      }
    }
    if (!moved) break;
  }
  routes = routes.filter((r) => r.length);
  // Assign routes to collectors: heaviest route to the largest vehicle.
  const sortedRoutes = routes.slice().sort((a, b) => routeLoad(b) - routeLoad(a));
  const sortedCollectors = collectors.slice().sort((a, b) => b.capacityKg - a.capacityKg);
  const assigned = sortedCollectors.map((c, i) => ({ collector: c, stops: sortedRoutes[i] || [] }));
  const unassigned = sortedRoutes.slice(sortedCollectors.length).flat();
  // Repair: savings merges respect the largest vehicle, so a route can
  // exceed a smaller collector's capacity after assignment. Move stops to
  // routes with spare capacity (cheapest insertion); if the whole fleet is
  // full, roll the stop to tomorrow instead of overloading a vehicle.
  for (const route of assigned) {
    while (routeLoad(route.stops) > route.collector.capacityKg && route.stops.length) {
      let best = null;
      for (const stop of route.stops) {
        for (const other of assigned) {
          if (other === route) continue;
          if (routeLoad(other.stops) + stop.kg > other.collector.capacityKg) continue;
          for (let pos = 0; pos <= other.stops.length; pos++) {
            const cand = other.stops.slice(0, pos).concat([stop], other.stops.slice(pos));
            const cost = routeDistance(depot, cand) - routeDistance(depot, other.stops);
            if (!best || cost < best.cost) best = { stop, other, cand, cost };
          }
        }
      }
      if (best) {
        route.stops = twoOpt(depot, route.stops.filter((s) => s !== best.stop));
        best.other.stops = twoOpt(depot, best.cand);
      } else {
        const stop = route.stops[route.stops.length - 1];
        route.stops = route.stops.slice(0, -1);
        unassigned.push(stop);
      }
    }
  }
  const plan = summarise(depot, assigned);
  plan.unassigned = unassigned;
  return plan;
}

function summarise(depot, routes) {
  const out = routes.map((r) => ({
    collector: r.collector,
    stops: r.stops,
    loadKg: routeLoad(r.stops),
    distanceKm: routeDistance(depot, r.stops),
  }));
  return {
    routes: out,
    totalDistanceKm: out.reduce((s, r) => s + r.distanceKm, 0),
    totalKg: out.reduce((s, r) => s + r.loadKg, 0),
    unassigned: [],
  };
}

// Impact estimate. Factors are deliberately conservative and labelled as
// estimates in the UI: a small petrol pickup/motorbike cart emits roughly
// 0.21 kg CO2 per km; diverting mixed recyclables from landfill avoids
// roughly 1.1 kg CO2e per kg collected (order-of-magnitude, material mix
// dependent). The point is relative comparison, not carbon accounting.
export const CO2_PER_KM = 0.21;
export const CO2E_AVOIDED_PER_KG = 1.1;

export function impact(plan, baseline) {
  const kmSaved = baseline ? baseline.totalDistanceKm - plan.totalDistanceKm : 0;
  return {
    kmSaved,
    pctSaved: baseline && baseline.totalDistanceKm > 0 ? (kmSaved / baseline.totalDistanceKm) * 100 : 0,
    co2SavedKg: kmSaved * CO2_PER_KM,
    divertedKg: plan.totalKg,
    co2eAvoidedKg: plan.totalKg * CO2E_AVOIDED_PER_KG,
  };
}
