// TMT Açılış Töreni web paneli: panel (/), OBS katmanı (/overlay), Roblox API
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const SIFRE = process.env.PANEL_SIFRE || "";
const ANAHTAR = process.env.ROBLOX_ANAHTAR || "";
const VERI = path.join(__dirname, "veri.json");
const PUB = path.join(__dirname, "public");

const KATMAN_ANAHTAR = crypto.createHash("sha256").update("katman:" + SIFRE).digest("hex").slice(0, 20);
if (!SIFRE || !ANAHTAR) console.warn("UYARI: PANEL_SIFRE ve ROBLOX_ANAHTAR ortam değişkenlerini ayarla.");

// Eurovision 2025 arka plan müzikleri (OBS Medya Kaynağı, klasördeki dosya adları)
const EUROVISION_2025 = [
  "01 - Underscore.mp3",
  "02 - Welcome Our Hosts.mp3",
  "03 - Party Underscore.mp3",
  "04 - Hosts Underscore.mp3",
  "05 - Postcard - Epic.mp3",
  "06 - Postcard - Traditional.mp3",
  "07 - Postcard - Summer.mp3",
  "08 - Postcard - Urban.mp3",
  "09 - Postcard - Euphoric.mp3",
  "10 - Postcard - Club.mp3",
  "11 - Postcard - Dreamy.mp3",
  "12 - Postcard - Robots.mp3",
  "13 - Postcard - Nature.mp3",
  "14 - Stage Ready.mp3",
  "15 - Scene Change.mp3",
  "16 - How To Vote.mp3",
  "17 - The Lines Are Closed.mp3",
  "18 - Semi-Final Results.mp3",
  "19 - One Space Remains.mp3",
  "20 - Last To Qualify.mp3",
  "21 - Semi-Final Qualifiers.mp3",
  "22 - Jury Results.mp3",
  "23 - The Public Vote.mp3",
  "24 - Winner's Walk.mp3",
  "25 - See You Radiate (Basel 2025 Theme).mp3",
].map((dosya) => ({ sanatci: "Eurovision 2025", ad: dosya.replace(/\.mp3$/, "").replace(/^\d+\s*-\s*/, ""), dosya, url: "" }));

const VARSAYILAN = {
  sayacBitis: 0,
  kamera: "Serbest",
  panel: 0,
  konusmaciElle: false,
  konusmaci: { isim: "", unvan: "" },
  paneller: [
    { Baslik: "TRANSFER OLANLAR", Satirlar: ["İsim Soyisim  —  Branş"] },
    { Baslik: "YÖNETİM KURULU", Satirlar: ["İsim Soyisim  —  Görev"] },
  ],
  sorular: [
    { Soru: "Örnek soru", Secenekler: ["A", "B", "C", "D"], Dogru: 1 },
  ],
  muzik: { liste: EUROVISION_2025, sira: 0, caliyor: false, ses: 0.5, surum: 0 },
  ekran: "basliyor",
  durumMuzik: { acik: true, basliyor: -1, bekleme: -1, konusma: -1, soru: -1, egg: -1, ara: -1, bitis: -1 },
  obsKatman: { logo: true, sayac: true, altYazi: true, panel: true, test: true, muzikBar: true },
};

let durum = VARSAYILAN;
try { durum = { ...VARSAYILAN, ...JSON.parse(fs.readFileSync(VERI, "utf8")) }; } catch {}
const kaydet = () => fs.writeFile(VERI, JSON.stringify(durum), () => {});

let komutNo = 0;
const komutlar = []; // {id, tip, veri}
const sunucular = {}; // jobId -> rapor

function canli() {
  const simdi = Date.now();
  const aktif = Object.values(sunucular).filter((s) => simdi - s.zaman < 15000);
  const birlesik = { sunucuSayisi: aktif.length, oyuncular: 0, konusmaci: null, soru: null, skor: null, egg: null };
  for (const s of aktif) {
    birlesik.oyuncular += s.oyuncular || 0;
    if (s.konusmaci && s.konusmaci.isim) birlesik.konusmaci = s.konusmaci;
    if (s.soru) birlesik.soru = s.soru;
    if (s.skor && (!birlesik.skor || s.skor.zaman > birlesik.skor.zaman)) birlesik.skor = s.skor;
    if (s.egg) birlesik.egg = s.egg;
  }
  return birlesik;
}

function esit(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

function gonder(res, kod, veri, tur = "application/json") {
  res.writeHead(kod, { "Content-Type": tur + "; charset=utf-8", "Cache-Control": "no-store" });
  res.end(typeof veri === "string" ? veri : JSON.stringify(veri));
}

function govde(req) {
  return new Promise((ok) => {
    let b = "";
    req.on("data", (c) => { b += c; if (b.length > 200000) req.destroy(); });
    req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } });
  });
}

// ---- aşama: ekrana / oyundaki duruma göre; değişince o aşamanın müziğine geç
function asama(c = canli()) {
  if (durum.ekran && durum.ekran !== "canli") return durum.ekran;
  if (c.egg) return "egg";
  if (c.soru) return "soru";
  if ((durum.konusmaciElle && durum.konusmaci.isim) || c.konusmaci) return "konusma";
  return "bekleme";
}
let sonAsama = null;
setInterval(() => {
  const a = asama();
  if (a === sonAsama) return;
  sonAsama = a;
  const dm = durum.durumMuzik || {}, m = durum.muzik, i = Number(dm[a]);
  if (dm.acik && i >= 0 && i < m.liste.length && i !== m.sira) {
    m.sira = i; m.surum++; m.caliyor = true; kaydet();
  }
}, 1000);

const AYAR_ANAHTARLARI = ["sayacBitis", "kamera", "panel", "konusmaciElle", "konusmaci", "paneller", "sorular", "muzik", "obsKatman", "ekran", "durumMuzik"];
const KOMUTLAR = new Set(["Egg", "SonrakiSoru", "Soru", "SkorGoster", "TestSifirla"]);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const p = u.pathname;

  // ---- Roblox
  if (p.startsWith("/api/roblox/")) {
    if (!esit(req.headers["x-anahtar"], ANAHTAR)) return gonder(res, 401, { hata: "anahtar" });
    if (p === "/api/roblox/durum") {
      const son = Number(u.searchParams.get("son") || 0);
      return gonder(res, 200, { durum, komutlar: komutlar.filter((k) => k.id > son), sonKomut: komutNo, zaman: Date.now() / 1000 });
    }
    if (p === "/api/roblox/rapor" && req.method === "POST") {
      const b = await govde(req);
      if (typeof b.jobId === "string") sunucular[b.jobId.slice(0, 64)] = { ...b, zaman: Date.now() };
      return gonder(res, 200, { ok: true });
    }
  }

  // ---- Panel (şifreli)
  if (p.startsWith("/api/panel/")) {
    if (!esit(req.headers["x-sifre"], SIFRE)) return gonder(res, 401, { hata: "sifre" });
    if (p === "/api/panel/durum") return gonder(res, 200, { durum, canli: canli(), asama: asama(), zaman: Date.now() / 1000, katmanAnahtar: KATMAN_ANAHTAR });
    if (p === "/api/panel/ayar" && req.method === "POST") {
      const b = await govde(req);
      for (const k of AYAR_ANAHTARLARI) if (k in b) durum[k] = b[k];
      kaydet();
      return gonder(res, 200, { ok: true, durum });
    }
    if (p === "/api/panel/komut" && req.method === "POST") {
      const b = await govde(req);
      if (!KOMUTLAR.has(b.tip)) return gonder(res, 400, { hata: "komut" });
      komutlar.push({ id: ++komutNo, tip: b.tip, veri: b.veri ?? null, zaman: Date.now() });
      while (komutlar.length > 30) komutlar.shift();
      return gonder(res, 200, { ok: true, id: komutNo });
    }
  }

  // ---- OBS katmanı (?k= anahtarı panelde yazar)
  if (p.startsWith("/api/overlay")) {
    if (!esit(u.searchParams.get("k"), KATMAN_ANAHTAR)) return gonder(res, 401, { hata: "k" });
  }
  if (p === "/api/overlay/sonraki" && req.method === "POST") {
    const m = durum.muzik;
    if (Number(u.searchParams.get("surum")) === m.surum && m.liste.length) {
      m.sira = (m.sira + 1) % m.liste.length; m.surum++; kaydet();
    }
    return gonder(res, 200, { ok: true });
  }
  if (p === "/api/overlay") {
    const c = canli();
    const pan = durum.paneller[durum.panel - 1] || null;
    return gonder(res, 200, {
      zaman: Date.now() / 1000,
      sayacBitis: durum.sayacBitis,
      panel: pan,
      konusmaci: durum.konusmaciElle ? durum.konusmaci : (c.konusmaci || { isim: "", unvan: "" }),
      soru: c.soru, skor: c.skor, egg: c.egg,
      muzik: durum.muzik,
      katman: durum.obsKatman,
      ekran: durum.ekran || "canli", asama: asama(c),
    });
  }
  if (p === "/saglik") return gonder(res, 200, "ok", "text/plain");

  // ---- statik
  const dosya = p === "/" ? "panel.html" : p === "/overlay" ? "overlay.html" : p.slice(1);
  const tam = path.join(PUB, path.normalize(dosya).replace(/^(\.\.[\/\\])+/, ""));
  if (!tam.startsWith(PUB)) return gonder(res, 404, "yok", "text/plain");
  fs.readFile(tam, (e, d) => {
    if (e) return gonder(res, 404, "yok", "text/plain");
    res.writeHead(200, { "Content-Type": MIME[path.extname(tam)] || "application/octet-stream" });
    res.end(d);
  });
}).listen(PORT, () => console.log("TMT tören paneli :" + PORT));
