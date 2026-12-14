# ReRoute — pickup routing for community waste banks

**Arbiter Hacks V1 · Theme Track: Rethinking Waste**

Indonesia has thousands of community waste banks (*bank sampah*): households
save sorted recyclables, and collectors ride out on motorbike carts to pick
them up. Requests arrive over WhatsApp and are dispatched in request order —
so collectors criss-cross the same neighbourhood, burn fuel, and sometimes
skip far households entirely. Recyclables that are never picked up end up
burned or landfilled.

**ReRoute turns a day of pickup requests into capacity-feasible collector
routes that minimise total distance.** On the built-in demo day (18 requests,
285 kg, 3 collectors around Kartasura, Sukoharjo), planned routes travel
**41.4 km instead of 95.3 km unplanned — 56% less distance** for exactly the
same pickups.

## What it does

- Live map of today's pickup requests (click the map to add one), sized by kg
- One-click route optimisation with per-collector stop lists, loads and km
- Side-by-side comparison against unplanned (request-order) dispatch
- Impact panel: kg diverted from landfill, km and CO₂e saved (labelled estimates)
- Overflow handling: requests beyond fleet capacity roll to tomorrow, never
  silently overload a vehicle
- Fully offline: no map tiles, no API keys, no build step, zero dependencies

## How it works

The solver (`src/solver.js`) is a small, deterministic capacitated vehicle
routing implementation:

1. **Clarke–Wright savings** construction — merge single-stop routes where
   merging saves the most distance, respecting vehicle capacity.
2. **2-opt** improvement inside each route.
3. **Relocate local search** — move stops between routes while it helps.
4. **Capacity repair** — after assigning routes to specific collectors, move
   stops off any overloaded vehicle (cheapest insertion) or roll them to the
   next day.

Same input → same plan, so every number in the demo is reproducible. The
solver is pure functions shared by the browser UI and the Node test suite.

## Run it

```bash
npm start          # zero-dependency static server
# open http://localhost:4173
npm test           # solver tests (capacity, coverage, determinism, overflow)
```

Or just open `index.html` through any static file server. Requires Node 18+
only for the dev server/tests; the app itself is plain HTML/CSS/JS.

## Measuring whether it worked

The waste problem targeted: recyclables that never get collected because
unplanned pickup rounds are too long and expensive for community collectors.
Success is measurable per waste bank per day: (1) total collector km for the
same set of pickups, (2) kg of recyclables actually collected vs requested,
(3) share of requests served same-day. ReRoute reports all three; the demo
day shows −56% km at 100% same-day service.

Impact factors are deliberately conservative estimates for relative
comparison (≈0.21 kg CO₂/km for a small petrol cart; ≈1.1 kg CO₂e avoided per
kg of mixed recyclables diverted), not carbon accounting.

## What's next

- WhatsApp intake: parse "jemput besok, 12 kg botol PET" messages into requests
- Real road distances (OSRM) instead of the local km grid
- Multi-day scheduling and material-specific vehicle compartments
- Collector payout ledger per kg, matching how waste banks already pay savers
