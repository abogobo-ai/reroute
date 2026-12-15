// Demo scenario: one morning of pickup requests around a community waste
// bank (bank sampah) in Kartasura, Sukoharjo, Indonesia. Coordinates are a
// local km grid relative to the depot — no map tiles, no API keys, works
// fully offline. Households message the waste bank; collectors ride out
// with motorbike carts. Materials mirror what Indonesian waste banks buy.

export const DEPOT = { name: "Bank Sampah Kartasura", x: 0, y: 0 };

export const COLLECTORS = [
  { id: "c1", name: "Pak Darto", vehicle: "Motor cart", capacityKg: 120 },
  { id: "c2", name: "Bu Sari", vehicle: "Motor cart", capacityKg: 100 },
  { id: "c3", name: "Mas Bima", vehicle: "Pickup trike", capacityKg: 150 },
];

export const MATERIALS = ["PET bottles", "Cardboard", "Mixed plastic", "Metal cans", "Glass", "Paper"];

let seq = 0;
const p = (name, x, y, kg, material) => ({ id: "p" + ++seq, name, x, y, kg, material });

export const SEED_PICKUPS = [
  p("Warung Bu Tini", 1.8, 2.4, 18, "PET bottles"),
  p("Kos Melati", 2.6, 1.1, 12, "Mixed plastic"),
  p("SD Kartasura 1", -1.4, 2.9, 26, "Paper"),
  p("Masjid Al-Ikhlas", -2.8, 1.6, 9, "Cardboard"),
  p("Toko Berkah", 3.4, -0.8, 22, "Cardboard"),
  p("Kampus dorm A", 1.2, -2.6, 15, "PET bottles"),
  p("Pasar Kartasura stall 12", -0.7, -3.1, 30, "Mixed plastic"),
  p("Bengkel Jaya", -3.5, -1.2, 20, "Metal cans"),
  p("Rumah Pak RT 04", 0.6, 3.8, 8, "Glass"),
  p("Kafe Senja", 4.1, 1.9, 14, "Glass"),
  p("Laundry Kilat", -2.1, -2.4, 11, "PET bottles"),
  p("Apotek Sehat", 2.2, 3.3, 7, "Cardboard"),
  p("Kos Anggrek", -3.9, 0.4, 13, "Mixed plastic"),
  p("Warung Padang Sederhana", 0.9, -1.5, 19, "Metal cans"),
  p("Fotokopi Mahasiswa", 3.0, 0.6, 10, "Paper"),
  p("Rumah Bu Lastri", -1.1, 1.8, 6, "PET bottles"),
  p("Minimarket gate", -4.4, -2.9, 24, "Cardboard"),
  p("Pondok pesantren", 1.5, 4.6, 21, "Mixed plastic"),
];

// Busy-day scenario: 40 requests (a Saturday after a neighbourhood clean-up
// drive). Deterministic seeded generator so demo numbers reproduce exactly.
// Total load is kept inside fleet capacity (370 kg) so the demo shows a full
// same-day service, just at scale.
export function busyDayPickups() {
  let seed = 20261216;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const kinds = ["Warung", "Kos", "Rumah", "Toko", "Laundry", "Kafe", "Bengkel", "Sekolah", "Masjid", "Apotek"];
  const names = ["Melati", "Anggrek", "Berkah", "Senja", "Kilat", "Jaya", "Sehat", "Baru", "Makmur", "Sari",
    "Utama", "Raya", "Indah", "Lestari", "Murni", "Cahaya", "Fajar", "Bumi", "Asri", "Permata"];
  // Four neighbourhood clusters around the depot, like real RT/RW groupings.
  const clusters = [[2.6, 2.2], [-2.8, 1.8], [-1.6, -3.0], [3.2, -1.6]];
  const out = [];
  for (let i = 0; i < 40; i++) {
    const [cx, cy] = clusters[i % clusters.length];
    out.push({
      id: "b" + (i + 1),
      name: `${kinds[Math.floor(rnd() * kinds.length)]} ${names[Math.floor(rnd() * names.length)]}`,
      x: Math.round((cx + (rnd() - 0.5) * 2.6) * 10) / 10,
      y: Math.round((cy + (rnd() - 0.5) * 2.6) * 10) / 10,
      kg: 4 + Math.floor(rnd() * 9), // 4–12 kg, avg 8 → ~320 kg total
      material: MATERIALS[Math.floor(rnd() * MATERIALS.length)],
    });
  }
  return out;
}
