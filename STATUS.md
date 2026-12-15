# Arbiter Hacks V1 — STATUS (tahap 1, 2026-12-14 malam WIB)

## ⚠ Kaveat hadiah — baca dulu
Headline "$7.800" menyesatkan. Halaman resmi Devpost (dicek 2026-12-14):
- Juara 1 tiap track: **$100 cash** + $1.000 Adaption credits + $1.000 Deployxa credits (ditampilkan sebagai "$2.100")
- Juara 2 tiap track: **$50 cash** + $1.000 Adaption + $500 Deployxa (ditampilkan "$1.550")
- Participation Prize: **$500 Adaption credits saja, $0 cash**
- Total cash riil seluruh event = $300. Nilai kredit sponsor belum terbukti bisa dicairkan.
Tetap digarap atas perintah xuqing "semuanya gas", tapi EV tunainya kecil — jangan korbankan garapan lain demi ini.

## Syarat submit persis (arbiter-hacks-v1.devpost.com, dicek 2026-12-14)
- Students 13+ saja, solo atau tim 1–4, worldwide kecuali pengecualian standar Devpost (Indonesia aman). xuqing terdaftar solo abogobo-ai.
- Dua track, pilih satu (boleh ganti sebelum deadline): **General** (build anything) / **Theme: Rethinking Waste** (reduce/sort/recycle, tema harus sentral).
- Wajib: (1) repo publik GitHub/GitLab, (2) video demo 2–3 menit di YouTube/Vimeo, (3) deskripsi tertulis (what/how/next), (4) Theme saja: 1 paragraf masalah sampah spesifik + cara mengukur keberhasilan. Tanpa repo/video = ineligible.
- **Deadline: 21 Des 2026 00:00 EST = 21 Des 12:00 WIB.** Late = tidak dinilai. Peserta terdaftar ±2.328 (14 Des). Gallery proyek BELUM dipublish organizer — proyek peserta lain tidak terlihat, bedah kompetitor tidak bisa dilakukan dari publik.
- Rubrik Theme: Impact on Waste 35% · Technical Execution 25% · Feasibility 20% · Presentation 20%.
- Rubrik General: Technical 35% · Innovation 25% · Completeness/Polish 25% · Presentation 15%.
- Juri dari Microsoft, Amazon, AMD, Apple, PayPal, Uber, Goldman Sachs, dll.

## Konsep terpilih: ReRoute (Theme Track)
Routing jemputan untuk bank sampah komunitas: request jemput (rumah/warung, kg, material) → rute kolektor berkapasitas yang meminimalkan jarak. Alasan:
- Beda dari yang pasti ramai: contoh resmi tema adalah "tool identifikasi recyclable" + vision sorter — mayoritas peserta Theme akan ke sana. Routing/logistik nyaris kosong.
- Impact terukur persis seperti diminta rubrik: km kolektor, kg terangkut, % request terlayani hari yang sama. Demo: 95,3 km → 41,4 km (−56%) untuk 18 request/285 kg yang sama.
- Konteks Indonesia asli (bank sampah Kartasura, Sukoharjo — daerah xuqing), feasibility story kuat, bukan aplikasi generik.
- Teknis substantif tapi realistis solo: solver CVRP sendiri (Clarke–Wright savings + 2-opt + relocate + capacity repair), deterministik, ada test suite.
- Nol dependensi/API key/tiles — demo tidak bisa mati karena layanan luar; deploy statis gratis tanpa kartu (GitHub Pages).

## Sudah jadi (fondasi malam ini, lokal saja — belum push/submit)
- `index.html` + `src/app.js` + `src/styles.css` — dashboard peta SVG (grid km), klik peta tambah request, form tambah/hapus request, tombol Optimise vs Unplanned, panel statistik impact, daftar rute per kolektor.
- `src/solver.js` — solver CVRP murni (browser + Node), `src/data.js` — skenario demo 18 request Kartasura, 3 kolektor.
- `tests/solver.test.mjs` — LULUS: semua request tepat sekali, kapasitas dihormati, optimised −56,5% vs naive, deterministik, overflow dilaporkan bukan overload. (`npm test`)
- `server.mjs` + `package.json` — `npm start` → http://localhost:4173 (terverifikasi 200 + screenshot Playwright).
- `README.md` — termasuk paragraf masalah+pengukuran untuk syarat Theme.
- `media/01-requests.png`, `02-optimised.png`, `03-unplanned.png` — screenshot awal 1400×1000.
- Repo git lokal ter-commit (belum ada remote/push).

## Sisa kerja + jadwal sampai 21 Des 12:00 WIB
1. ~~**15–16 Des** — polish UI~~ **SELESAI 16 Des pagi**: animasi draw-on rute + nomor urut stop di peta, panel before/after (bar unplanned vs plan), mode "Busy day" 40 request deterministik (209,1 → 47,6 km, −77,2%, 302 kg, semua terlayani), ekspor sheet rute WhatsApp per kolektor + copy-all (`src/export.js`, ter-test), test kasus tepi (hari kosong, muatan tunggal > kapasitas, semua di depot, busy day). `npm test` lulus; UI diverifikasi Playwright nol page-error, screenshot `media/02-optimised.png` diperbarui + `media/04-busy-day.png` baru.
2. **17 Des** — push repo publik GitHub abogobo-ai + deploy GitHub Pages (URL live untuk juri; syarat resmi tidak mewajibkan live link, tapi membantu Presentation/Feasibility). Cek track terpilih di Devpost = Theme.
3. **18 Des** — rekam video demo 2–3 menit (narasi Inggris, alur: masalah bank sampah → request masuk → unplanned 95 km → optimise 41 km → tambah request live → impact). Upload YouTube unlisted.
4. **19 Des** — tulis deskripsi Devpost (what/how/next + paragraf Theme), galeri screenshot final, submit. JANGAN mepet 21 Des.
5. **20 Des** — buffer perbaikan; verifikasi submission tampil benar.
6. **21 Des 12:00 WIB** — deadline keras.

Catatan: jangan submit sebelum video+repo publik siap (keduanya syarat eligibility). Submit dari agen utama via browser cloud dengan login tersimpan abogobo-ai.
