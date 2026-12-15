// WhatsApp-ready route sheets. Waste-bank collectors in Indonesia are
// dispatched over WhatsApp, not dashboards — so the plan's real output is a
// plain-text message each collector can read on a cheap phone, in order,
// with loads and a running total. Pure functions: unit-tested in Node.

export function formatRouteMessage(route, depotName = "Bank Sampah") {
  const { collector, stops, loadKg, distanceKm } = route;
  const lines = [
    `*Rute jemputan — ${collector.name}* (${collector.vehicle})`,
    `Start & finish: ${depotName}`,
    `${stops.length} titik · total ${Math.round(loadKg)} kg · ±${distanceKm.toFixed(1)} km`,
    "",
  ];
  let running = 0;
  stops.forEach((s, i) => {
    running += s.kg;
    lines.push(`${i + 1}. ${s.name} — ${s.kg} kg ${s.material} (muatan: ${Math.round(running)} kg)`);
  });
  lines.push("", "Balas *SELESAI* + foto timbangan setelah titik terakhir. Terima kasih! ♻");
  return lines.join("\n");
}

export function formatAllMessages(plan, depotName) {
  return plan.routes
    .filter((r) => r.stops.length)
    .map((r) => formatRouteMessage(r, depotName))
    .join("\n\n————————————\n\n");
}
