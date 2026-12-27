"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
let logoData = null; // {bytes:Uint8Array, ext, mime, dataUrl, w, h}
let references = []; // {id, jenis, penulis, judul, tahun, sumber, url, ringkasan, dipilih}
let sections = []; // {judul, isi}
let refSeq = 1;

function formData() {
  return {
    judul: $("judul").value.trim(), matkul: $("matkul").value.trim(), dosen: $("dosen").value.trim(),
    penyusun: $("penyusun").value.split("\n").map(s => s.trim()).filter(Boolean),
    nim: $("nim").value.trim(), halaman: Math.min(30, Math.max(5, parseInt($("halaman").value) || 12)),
    gaya: $("gaya").value, dalil: $("sertakanDalil").checked, sitasi: $("gayaSitasi").value,
    fakultas: $("fakultas").value.trim(), prodi: $("prodi").value.trim(),
    institusi: $("institusi").value.trim(), kota: $("kota").value.trim(), tahun: $("tahun").value.trim(),
    alamat: $("alamat").value.trim(), telepon: $("telepon").value.trim(),
    website: $("website").value.trim(), email: $("email").value.trim()
  };
}

function renderCover() {
  const f = formData();
  const kontak = [f.alamat, [f.telepon ? "Telp./Fax. " + f.telepon : "", f.kota, f.website ? "website : " + f.website : "", f.email ? "e-mail: " + f.email : ""].filter(Boolean).join(" ")].filter(Boolean);
  $("coverPreview").innerHTML =
    `<div class="judul">${esc(f.judul || "Judul Makalah")}</div>` +
    `<p style="margin-top:28px">Disusun guna memenuhi tugas mata kuliah ${esc(f.matkul || "...")}</p>` +
    `<p>Dosen Pengampu:<br>${esc(f.dosen || "...")}</p>` +
    (logoData ? `<img class="logo" src="${logoData.dataUrl}" alt="Logo instansi">` : `<div class="logo-empty">Logo instansi tampil di sini</div>`) +
    `<p>Disusun Oleh:<br>${f.penyusun.length ? f.penyusun.map(esc).join("<br>") : "..."}${f.nim ? "<br>NIM. " + esc(f.nim) : ""}</p>` +
    `<div class="blok"><p>${esc(f.fakultas)}</p><p>Program Studi ${esc(f.prodi)}</p><p>${esc(f.institusi)}</p><p>${esc(f.kota)}</p></div>` +
    (kontak.length ? `<p class="kontak">${kontak.map(esc).join("<br>")}</p>` : "");
}
["judul","matkul","dosen","penyusun","nim","fakultas","prodi","institusi","kota","tahun","alamat","telepon","website","email"]
  .forEach(id => $(id).addEventListener("input", renderCover));
// Ayat dan hadis aktif secara bawaan untuk gaya PAI, user tetap bisa mengubahnya sendiri
$("gaya").addEventListener("change", () => { $("sertakanDalil").checked = $("gaya").value === "PAI"; });
$("gayaSitasi").addEventListener("change", () => {
  const dp = sections.find(s => s.judul === "Daftar Pustaka");
  if (dp) dp.isi = buildPustakaText(chosenRefs(), dalilSources(sections), formData().sitasi, formData().dalil);
  if (sections.length) renderOutput();
});

$("logoInput").addEventListener("change", async e => {
  const file = e.target.files[0]; if (!file) return;
  const buf = new Uint8Array(await file.arrayBuffer());
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace("jpg", "jpeg");
  const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
  const img = new Image(); await new Promise(r => { img.onload = r; img.src = dataUrl; });
  logoData = { bytes: buf, ext: ["png","jpeg","gif"].includes(ext) ? ext : "png", dataUrl, w: img.naturalWidth || 600, h: img.naturalHeight || 600 };
  $("logoThumb").src = dataUrl; $("logoThumb").hidden = false; $("removeLogo").hidden = false;
  renderCover();
});
$("removeLogo").addEventListener("click", () => {
  logoData = null; $("logoThumb").hidden = true; $("removeLogo").hidden = true; $("logoInput").value = ""; renderCover();
});

/* ---------- Kunci API Gemini ---------- */
function getKey() { return localStorage.getItem("geminiApiKey") || ""; }
function keyMsg(msg, err) { const el = $("keyStatus"); el.textContent = msg; el.className = "status" + (err ? " error" : ""); }
$("btnSettings").addEventListener("click", () => { $("settingsPanel").hidden = !$("settingsPanel").hidden; });
$("saveKey").addEventListener("click", () => {
  const k = $("apiKey").value.trim();
  if (!k) return keyMsg("Kuncinya masih kosong. Tempel kunci API dari Google AI Studio dulu.", true);
  localStorage.setItem("geminiApiKey", k); localStorage.setItem("geminiModel", $("model").value);
  $("apiKey").value = ""; keyMsg("Kunci tersimpan di browser ini. Sekarang fitur AI bisa dipakai.");
});
$("clearKey").addEventListener("click", () => { localStorage.removeItem("geminiApiKey"); keyMsg("Kunci dihapus dari browser ini."); });
$("testKey").addEventListener("click", async () => {
  try { keyMsg("Mengetes kunci..."); await gemini("Balas dengan kata: siap", 20); keyMsg("Kunci berfungsi. Model " + $("model").value + " bisa dipakai."); }
  catch (e) { keyMsg(e.message, true); }
});
if (localStorage.getItem("geminiModel")) $("model").value = localStorage.getItem("geminiModel");
if (getKey()) keyMsg("Kunci API sudah tersimpan di browser ini.");
else $("settingsPanel").hidden = false;

async function gemini(prompt, maxTokens) {
  const key = getKey();
  if (!key) throw new Error("Kunci API Gemini belum diisi. Buka tombol Kunci API di atas, buat kunci gratis di Google AI Studio, lalu simpan di sini.");
  const model = $("model").value;
  let res;
  try {
    res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7, maxOutputTokens: maxTokens || 4096 } })
    });
  } catch (e) { throw new Error("Tidak bisa menghubungi Google. Periksa koneksi internet lalu coba lagi."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (data.error && data.error.message) || "";
    if (res.status === 400 || res.status === 403) throw new Error("Kunci API ditolak Google. Periksa lagi kuncinya, pastikan disalin utuh dari Google AI Studio. " + m);
    if (res.status === 404) throw new Error("Model " + model + " tidak tersedia untuk kunci ini. Coba pilih model lain di pengaturan Kunci API.");
    if (res.status === 429) throw new Error("Kuota gratis Gemini sedang habis atau terlalu cepat. Tunggu sebentar lalu coba lagi.");
    throw new Error("Google mengembalikan error " + res.status + ". " + m);
  }
  const text = (((data.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text || "").join("") || "";
  if (!text.trim()) throw new Error("AI tidak mengembalikan teks. Coba lagi, atau persingkat judul dan referensinya.");
  return text.trim();
}

/* ---------- Referensi ---------- */
function refLabel(r) { return [r.penulis, r.tahun ? "(" + r.tahun + ")" : "", r.judul, r.sumber, r.url].filter(Boolean).join(". "); }
/* ---------- Gaya sitasi: footnote, APA, Turabian, bodynote ---------- */
function penulisSingkat(r) {
  const pertama = String(r.penulis || "").split(/,| dan | & /)[0].trim();
  if (!pertama) return "Anonim";
  const kata = pertama.split(/\s+/);
  return kata[kata.length - 1];
}
function sitasiDalamTeks(r, gaya, halaman) {
  const hlm = halaman || r.halaman || "";
  if (gaya === "apa") return "(" + penulisSingkat(r) + (r.tahun ? ", " + r.tahun : "") + (hlm ? ", hlm. " + hlm : "") + ")";
  return "(" + penulisSingkat(r) + (r.tahun ? " " + r.tahun : "") + (hlm ? ": " + hlm : "") + ")"; // bodynote
}
function formatPustakaRef(r, gaya) {
  if (gaya === "apa") return [r.penulis, r.tahun ? "(" + r.tahun + ")" : "", r.judul, r.sumber, r.url].filter(Boolean).join(". ") + ".";
  if (gaya === "bodynote") return [r.penulis, r.tahun, r.judul, r.sumber, r.url].filter(Boolean).join(". ") + ".";
  // Turabian dan footnote: bibliografi penulis, judul, sumber, tahun
  return [r.penulis, r.judul, [r.sumber, r.tahun].filter(Boolean).join(", "), r.url].filter(Boolean).join(". ") + ".";
}
function formatCatatanKaki(r, gaya, halaman) {
  const hlm = halaman || r.halaman || "";
  if (gaya === "turabian") {
    return [r.penulis, r.judul, [r.sumber, r.tahun].filter(Boolean).join(", ")].filter(Boolean).join(", ")
      + (hlm ? ", " + hlm : "") + (r.url ? ", " + r.url : "") + ".";
  }
  return refLabel(r) + (hlm ? ", hlm. " + hlm : "") + ".";
}
function gayaCatatanKaki(gaya) { return gaya === "footnote" || gaya === "turabian"; }
function buildPustakaText(refs, dalilList, gaya, sertakanDalil) {
  const pustaka = refs.map(r => formatPustakaRef(r, gaya));
  if (sertakanDalil) (dalilList || []).forEach(s => {
    if (/^QS\./i.test(s)) { if (!pustaka.some(p => /Al-Qur/i.test(p))) pustaka.push("Al-Qur'an al-Karim."); }
    else pustaka.push(s + ".");
  });
  return pustaka.length ? pustaka.sort().join("\n") : "Belum ada referensi terpilih.";
}
function renderRefs() {
  const box = $("refList");
  if (!references.length) { box.innerHTML = '<p class="hint">Belum ada referensi. Cari jurnal atau tambah manual dulu.</p>'; return; }
  box.innerHTML = references.map(r =>
    `<div class="ref"><label><input type="checkbox" data-ref="${r.id}" ${r.dipilih ? "checked" : ""}>
     <span><span class="badge">${esc(r.jenis)}</span><b>${esc(r.judul)}</b>
     <span class="meta"><br>${esc([r.penulis, r.tahun, r.sumber].filter(Boolean).join(" · "))}${r.url ? `<br><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : ""}</span></span></label>
     <div class="acts"><button class="btn" data-del="${r.id}" type="button">Hapus</button></div></div>`).join("");
  box.querySelectorAll("[data-ref]").forEach(cb => cb.addEventListener("change", () => {
    const r = references.find(x => x.id == cb.dataset.ref); if (r) r.dipilih = cb.checked;
  }));
  box.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => {
    references = references.filter(x => x.id != b.dataset.del); renderRefs();
  }));
}
function addReference(r) {
  if (references.some(x => x.judul.toLowerCase() === r.judul.toLowerCase())) return false;
  references.push(Object.assign({ id: refSeq++, dipilih: true, ringkasan: "" }, r)); renderRefs(); return true;
}
$("addRef").addEventListener("click", () => {
  const judul = $("refJudul").value.trim();
  if (!judul) return alert("Judul referensi wajib diisi.");
  addReference({ jenis: $("refJenis").value, penulis: $("refPenulis").value.trim(), judul,
    tahun: $("refTahun").value.trim(), sumber: $("refSumber").value.trim(), url: $("refUrl").value.trim(),
    halaman: $("refHalaman").value.trim() });
  ["refPenulis","refJudul","refTahun","refSumber","refUrl","refHalaman"].forEach(id => $(id).value = "");
});

async function searchJournals(q) {
  const results = [];
  const cr = fetch("https://api.crossref.org/works?rows=8&select=DOI,title,author,published,container-title,type&query.bibliographic=" + encodeURIComponent(q))
    .then(r => r.json()).then(d => (d.message.items || []).forEach(it => {
      const judul = (it.title || [])[0]; if (!judul) return;
      results.push({ jenis: it.type === "book" || it.type === "monograph" ? "Buku" : "Artikel",
        penulis: (it.author || []).map(a => [a.given, a.family].filter(Boolean).join(" ")).join(", "),
        judul, tahun: String((((it.published || {})["date-parts"] || [])[0] || [])[0] || ""),
        sumber: (it["container-title"] || [])[0] || "Crossref",
        url: it.DOI ? "https://doi.org/" + it.DOI : "" });
    })).catch(() => {});
  const dj = fetch("https://doaj.org/api/search/articles/" + encodeURIComponent(q) + "?pageSize=8")
    .then(r => r.json()).then(d => (d.results || []).forEach(it => {
      const b = it.bibjson || {}; if (!b.title) return;
      const doi = (b.identifier || []).find(i => i.type === "doi");
      const link = (b.link || [])[0];
      results.push({ jenis: "Artikel",
        penulis: (b.author || []).map(a => a.name).join(", "), judul: b.title,
        tahun: String(b.year || ""), sumber: (b.journal || {}).title || "DOAJ",
        url: doi ? "https://doi.org/" + doi.id : (link ? link.url : "") });
    })).catch(() => {});
  await Promise.all([cr, dj]);
  const seen = new Set();
  return results.filter(r => { const k = r.judul.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
}
$("btnSearch").addEventListener("click", async () => {
  const q = $("searchQuery").value.trim() || $("judul").value.trim();
  if (!q) return $("searchStatus").textContent = "Isi kata kunci atau judul makalah dulu.";
  const btn = $("btnSearch"); btn.disabled = true;
  $("searchStatus").textContent = "Mencari di Crossref dan DOAJ...";
  try {
    const found = await searchJournals(q);
    if (!found.length) { $("searchStatus").textContent = "Tidak ada hasil. Coba kata kunci yang lebih umum atau bahasa Inggris."; $("searchResults").innerHTML = ""; return; }
    $("searchStatus").textContent = "Ditemukan " + found.length + " referensi. Tekan Pakai untuk menjadikannya sitasi.";
    $("searchResults").innerHTML = found.map((r, i) =>
      `<div class="ref"><span class="badge">${esc(r.jenis)}</span><b>${esc(r.judul)}</b>
       <div class="meta">${esc([r.penulis, r.tahun, r.sumber].filter(Boolean).join(" · "))}${r.url ? `<br><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : ""}</div>
       <div class="acts"><button class="btn" data-use="${i}" type="button">Pakai referensi ini</button></div></div>`).join("");
    $("searchResults").querySelectorAll("[data-use]").forEach(b => b.addEventListener("click", () => {
      const ok = addReference(found[Number(b.dataset.use)]);
      b.textContent = ok ? "Sudah ditambahkan" : "Sudah ada di daftar"; b.disabled = true;
    }));
  } catch (e) { $("searchStatus").textContent = "Pencarian gagal. Periksa koneksi internet lalu coba lagi."; }
  btn.disabled = false;
});

$("pdfInput").addEventListener("change", async e => {
  const file = e.target.files[0]; if (!file) return;
  const st = $("pdfStatus"); st.textContent = "Membaca PDF " + file.name + "...";
  try {
    const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.2.67/build/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.2.67/build/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    let text = "";
    for (let p = 1; p <= Math.min(pdf.numPages, 6) && text.length < 12000; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      text += tc.items.map(i => i.str).join(" ") + "\n";
    }
    text = text.replace(/\s+/g, " ").trim();
    if (text.length < 80) throw new Error("Teks PDF tidak terbaca, mungkin hasil scan gambar. Tambahkan referensinya secara manual.");
    let meta = { jenis: "Artikel", penulis: "", judul: file.name.replace(/\.pdf$/i, ""), tahun: "", sumber: "", ringkasan: text.slice(0, 1500) };
    if (getKey()) {
      try {
        const out = await gemini("Dari cuplikan dokumen berikut, keluarkan JSON saja tanpa penjelasan: {\"jenis\":\"Artikel atau Skripsi atau Buku\",\"penulis\":\"\",\"judul\":\"\",\"tahun\":\"\",\"sumber\":\"jurnal/penerbit/universitas\",\"ringkasan\":\"ringkasan isi 3 kalimat untuk sitasi\"}. Bila tidak tahu, kosongkan, jangan mengarang.\n\n" + text.slice(0, 9000), 800);
        const j = JSON.parse(out.replace(/```json|```/g, "").trim());
        meta = Object.assign(meta, j);
      } catch (_) { /* tetap pakai metadata dasar */ }
    }
    addReference(Object.assign({ url: "" }, meta));
    st.textContent = "PDF terbaca dan ditambahkan sebagai referensi: " + meta.judul;
  } catch (err) { st.textContent = err.message; st.className = "status error"; }
  e.target.value = "";
});

/* ---------- Menulis makalah ---------- */
function chosenRefs() { return references.filter(r => r.dipilih); }
function refPromptList() {
  const refs = chosenRefs();
  if (!refs.length) return "Tidak ada referensi pilihan. Jangan membuat sitasi atau daftar pustaka karangan.";
  return refs.map((r, i) => `[${i + 1}] ${r.jenis}: ${refLabel(r)}${r.ringkasan ? " Ringkasan isi: " + r.ringkasan : ""}`).join("\n");
}
function isiToHtml(isi) {
  // Blok [AYAT]/[HADIS] tampil sebagai teks Arab kanan ke kiri.
  // Penanda sitasi tampil sesuai gaya: catatan kaki jadi sup, APA/bodynote jadi sitasi dalam teks.
  const gaya = formData().sitasi; const refs = chosenRefs();
  return esc(isi)
    .replace(/\[(AYAT|HADIS)\]\s*\n?([\s\S]*?)\n?\s*\[\/\1\]/g, (m, jenis, teks) =>
      `<div class="arab" dir="rtl" lang="ar" data-dalil="${jenis}">${teks.trim()}</div>`)
    .replace(/\[\^dalil:([^\n]+?)\](?=\s|$)/g, (m, sumber) =>
      gayaCatatanKaki(gaya) ? `<sup class="dalil-src" data-sumber="${sumber}">[${sumber}]</sup>`
        : `<span class="dalil-src" data-sumber="${sumber}" hidden></span>`)
    .replace(/\[\^(\d+)(?::([^\]]+))?\]/g, (m, n, hlm) => {
      const r = refs[Number(n) - 1];
      if (!r) return "";
      return gayaCatatanKaki(gaya)
        ? `<sup class="ref-src" data-ref="${n}" data-halaman="${hlm || ""}">[${n}]</sup>`
        : `<span class="ref-src" data-ref="${n}" data-halaman="${hlm || ""}">${esc(sitasiDalamTeks(r, gaya, hlm))}</span>`;
    });
}
function htmlToIsi(el) {
  // Kembalikan pratinjau yang diedit user ke format penanda, supaya catatan kaki Word tetap terbentuk
  let out = "";
  el.childNodes.forEach(node => {
    if (node.nodeType === 3) out += node.textContent;
    else if (node.classList && node.classList.contains("arab")) out += "\n[" + (node.dataset.dalil || "AYAT") + "]\n" + node.innerText.trim() + "\n[/" + (node.dataset.dalil || "AYAT") + "]\n";
    else if (node.classList && node.classList.contains("dalil-src")) out += "[^dalil:" + (node.dataset.sumber || node.innerText.replace(/^\[|\]$/g, "")) + "]";
    else if (node.classList && node.classList.contains("ref-src")) out += "[^" + node.dataset.ref + (node.dataset.halaman ? ":" + node.dataset.halaman : "") + "]";
    else if (node.tagName === "BR") out += "\n";
    else out += node.innerText;
  });
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
function renderOutput() {
  $("output").innerHTML = sections.map((s, i) =>
    `<div class="section-out"><h3>${esc(s.judul)}</h3><div class="body" contenteditable="true" data-sec="${i}">${isiToHtml(s.isi)}</div></div>`).join("");
  $("output").querySelectorAll("[data-sec]").forEach(el => el.addEventListener("input", () => { sections[Number(el.dataset.sec)].isi = htmlToIsi(el); }));
}
function dalilSources(secs) {
  const seen = new Set(); const out = [];
  secs.forEach(s => { const re = /\[\^dalil:([^\n]+?)\](?=\s|$)/g; let m; while ((m = re.exec(s.isi))) { const k = m[1].trim(); if (!seen.has(k)) { seen.add(k); out.push(k); } } });
  return out;
}
$("btnGenerate").addEventListener("click", async () => {
  const f = formData(); const st = $("genStatus");
  if (!f.judul) { st.textContent = "Judul makalah wajib diisi dulu."; st.className = "status error"; return; }
  if (!getKey()) { $("settingsPanel").hidden = false; $("settingsPanel").scrollIntoView({ behavior: "smooth" }); st.textContent = "Isi kunci API Gemini dulu di panel Kunci API di atas."; st.className = "status error"; return; }
  const btn = $("btnGenerate"); btn.disabled = true; st.className = "status";
  const words = Math.round(f.halaman * 230);
  const dalilInstruksi = f.dalil ? `
WAJIB sertakan dalil ayat Al-Quran dan hadis yang relevan dengan judul:
- Di BAB I bagian Latar Belakang sisipkan minimal 1 ayat dan 1 hadis. Di BAB II sisipkan minimal 1 ayat dan 1 hadis lain yang menguatkan pembahasan, jangan mengulang dalil yang sama persis.
- Format ayat persis seperti ini, blok Arab di baris tersendiri:
[AYAT]
teks Arab ayat
[/AYAT]
Artinya: "terjemahan Bahasa Indonesia ayat tersebut." (QS. Nama Surah [nomor surah]: nomor ayat)[^dalil:QS. Nama Surah [nomor surah]: nomor ayat]
- Format hadis persis seperti ini:
[HADIS]
teks Arab hadis
[/HADIS]
Artinya: "terjemahan Bahasa Indonesia hadis tersebut." (HR. Nama Perawi, no. nomor hadis)[^dalil:HR. Nama Perawi no. nomor hadis]
- Setelah kutipan, jelaskan kaitan dalil itu dengan judul makalah dalam 2 sampai 4 kalimat, jangan hanya menempel kutipan.
- Hanya pakai ayat dan hadis asli yang umum dikenal dan kamu yakini teks serta sumbernya. DILARANG mengarang teks Arab, nomor surah, nomor ayat, perawi, atau nomor hadis. Bila ragu nomor hadisnya, tulis perawinya saja tanpa nomor, contoh (HR. Muslim)[^dalil:HR. Muslim]. Bila ragu teks Arab hadisnya, lewati blok [HADIS] dan tulis terjemahannya saja dengan sumber perawinya.
- Penanda [^dalil:...] wajib ditulis persis seperti format di atas supaya menjadi catatan kaki di Word. Jangan menulis penanda dalil untuk sumber lain.` : `
Jangan menyisipkan ayat Al-Quran atau hadis, user mematikan pilihan dalil.`;
  const sitasiInstruksi = {
    footnote: "Gaya sitasi Footnote: sitasi referensi menjadi catatan kaki biasa di Word.",
    turabian: "Gaya sitasi Turabian: sitasi referensi menjadi catatan kaki Turabian dan bibliografi Turabian di Word.",
    apa: "Gaya sitasi APA: sitasi referensi tampil dalam teks berbentuk (penulis, tahun) dan daftar pustaka APA di Word.",
    bodynote: "Gaya sitasi Bodynote: sitasi referensi tampil dalam teks berbentuk (penulis tahun: halaman) tanpa catatan kaki di Word."
  }[f.sitasi] + " Apa pun gayanya, kamu tetap menandai sitasi referensi dengan penanda [^nomor] sesuai nomor referensi, contoh [^1], atau [^1:23] bila halaman kutipannya diketahui dari ringkasan referensi. Sistem yang mengubah penanda itu menjadi bentuk gaya sitasi terpilih, jadi jangan menulis sitasi dalam teks atau catatan kaki sendiri.";
  const base = `Kamu menulis makalah mahasiswa Indonesia gaya ${f.gaya} berjudul "${f.judul}" untuk mata kuliah ${f.matkul || "terkait"}. Target total sekitar ${words} kata. Bahasa Indonesia akademik yang natural, tidak kaku, tanpa tanda em dash. Jangan mengarang ayat, hadis, data, DOI, atau sumber. Sitasi referensi hanya dari daftar berikut. ${sitasiInstruksi}${dalilInstruksi}\nReferensi:\n${refPromptList()}\n`;
  const plan = [
    ["Kata Pengantar", "Tulis kata pengantar 4 sampai 5 paragraf: puji syukur, alasan judul dipilih, terima kasih kepada dosen pengampu " + (f.dosen || "") + " dan pihak terkait, kesadaran kekurangan, harapan bermanfaat. Akhiri dengan kota dan tahun: " + f.kota + ", " + f.tahun + ". Tanpa penanda sitasi."],
    ["BAB I Pendahuluan", "Tulis BAB I dengan subbab A. Latar Belakang, B. Rumusan Masalah (3 pertanyaan), C. Tujuan Penulisan, D. Manfaat Penulisan. Sekitar " + Math.round(words * 0.22) + " kata. Pakai sitasi penanda dari referensi bila relevan." + (f.dalil ? " Di Latar Belakang wajib sisipkan minimal 1 ayat dan 1 hadis relevan dengan format blok [AYAT] dan [HADIS] beserta terjemahan, sumber, dan penanda [^dalil:...] seperti instruksi." : "")],
    ["BAB II Pembahasan", "Tulis BAB II pembahasan utama dengan 3 subbab A, B, C yang runtut menjawab rumusan masalah. Sekitar " + Math.round(words * 0.58) + " kata. Sisipkan sitasi penanda dari referensi secara wajar di beberapa paragraf." + (f.dalil ? " Wajib sisipkan minimal 1 ayat dan 1 hadis lain yang menguatkan pembahasan dengan format blok [AYAT] dan [HADIS] beserta terjemahan, sumber, penjelasan kaitannya, dan penanda [^dalil:...] seperti instruksi." : "")],
    ["BAB III Penutup", "Tulis BAB III dengan subbab A. Kesimpulan dan B. Saran. Sekitar " + Math.round(words * 0.14) + " kata."]
  ];
  sections = []; renderOutput();
  try {
    for (const [judul, instruksi] of plan) {
      st.textContent = "AI sedang menulis " + judul + "...";
      const isi = await gemini(base + instruksi + "\nTulis isi saja, mulai langsung dari subbab atau paragraf pertama, jangan ulang judul bab.", 8192);
      sections.push({ judul, isi }); renderOutput();
    }
    sections.push({ judul: "Daftar Pustaka", isi: buildPustakaText(chosenRefs(), dalilSources(sections), f.sitasi, f.dalil) });
    renderOutput();
    st.textContent = "Makalah selesai ditulis. Periksa isinya, bisa diedit langsung di kotak teks, lalu tekan Unduh Word.";
  } catch (e) { st.textContent = e.message; st.className = "status error"; }
  btn.disabled = false;
});

/* ---------- Pembuat Word .docx ---------- */
const CRC_TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xFFFFFFFF; for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) { // files: [{name, data:Uint8Array}]
  const enc = new TextEncoder(); const chunks = []; const central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name); const crc = crc32(f.data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true);
    head.setUint32(14, crc, true); head.setUint32(18, f.data.length, true); head.setUint32(22, f.data.length, true);
    head.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(head.buffer), name, f.data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, f.data.length, true); cen.setUint32(24, f.data.length, true);
    cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const cenSize = central.reduce((a, c) => a + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((a, c) => a + c.length, 0)); let p = 0;
  for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}
const X = s => esc(s);
function run(text, o = {}) {
  if (o.arab) {
    const size = o.size || 14;
    return `<w:r><w:rPr><w:rFonts w:ascii="Traditional Arabic" w:hAnsi="Traditional Arabic" w:cs="Traditional Arabic"/><w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/><w:rtl/></w:rPr><w:t xml:space="preserve">${X(text)}</w:t></w:r>`;
  }
  const pr = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="${(o.size || 12) * 2}"/>${o.bold ? "<w:b/>" : ""}${o.italic ? "<w:i/>" : ""}${o.caps ? "<w:caps/>" : ""}</w:rPr>`;
  return `<w:r>${pr}<w:t xml:space="preserve">${X(text)}</w:t></w:r>`;
}
function para(content, o = {}) {
  const jc = o.rtl ? "right" : (o.align || "both");
  const spacing = o.single ? `<w:spacing w:line="240" w:lineRule="auto" w:after="${o.after ?? 0}"/>` : `<w:spacing w:line="360" w:lineRule="auto" w:after="${o.after ?? 120}"/>`;
  const ind = o.indent ? `<w:ind w:firstLine="720"/>` : "";
  const bidi = o.rtl ? "<w:bidi/>" : "";
  return `<w:p><w:pPr>${bidi}<w:jc w:val="${jc}"/>${spacing}${ind}</w:pPr>${content}</w:p>`;
}
function arabPara(text) {
  return para(run(text, { arab: true, size: 14 }), { rtl: true, after: 120 });
}
function isArabicText(text) {
  const arab = (text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return arab > 10 && arab > latin;
}
function bodyPara(text, ctx) {
  // Penanda [^n] / [^n:halaman] referensi dan [^dalil:sumber] ayat/hadis.
  // Footnote/Turabian: menjadi catatan kaki. APA/bodynote: sitasi dalam teks, dalil cukup sumber
  // yang sudah tertulis di kalimat sebelum penanda, jadi penandanya tidak dicetak lagi.
  const { gaya, refs, footnoteIds, dalilIds } = ctx;
  let out = ""; let last = 0;
  const re = /\[\^(?:(\d+)(?::([^\]]+))?\]|dalil:([^\n]+?)\](?=\s|$))/g; let m;
  while ((m = re.exec(text))) {
    out += run(text.slice(last, m.index));
    if (gayaCatatanKaki(gaya)) {
      const id = m[1] ? footnoteIds[Number(m[1])] : (dalilIds || {})[m[3].trim()];
      if (id) out += `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="${id}"/></w:r>`;
    } else if (m[1]) {
      const r = refs[Number(m[1]) - 1];
      if (r) out += run(" " + sitasiDalamTeks(r, gaya, m[2]));
    }
    last = m.index + m[0].length;
  }
  out += run(text.slice(last));
  return para(out, { indent: true });
}
function buildDocx(f, secs, refs, logo) {
  const enc = new TextEncoder();
  const footnoteIds = {}; refs.forEach((r, i) => footnoteIds[i + 1] = i + 1);
  const dalilList = dalilSources(secs);
  const dalilIds = {}; dalilList.forEach((s, i) => dalilIds[s] = refs.length + i + 1);
  const gaya = f.sitasi || "footnote";
  const ctx = { gaya, refs, footnoteIds, dalilIds };
  const sectPr = (footer) => `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1701" w:right="1701" w:bottom="1701" w:left="2268" w:header="720" w:footer="720"/>${footer ? '<w:footerReference w:type="default" r:id="rIdFooter"/>' : ""}</w:sectPr>`;
  let body = "";
  // Sampul
  body += para(run(f.judul.toUpperCase(), { bold: true, size: 14 }), { align: "center", single: true, after: 480 });
  body += para(run("Disusun guna memenuhi tugas mata kuliah " + f.matkul), { align: "center", single: true });
  body += para(run("Dosen Pengampu:"), { align: "center", single: true });
  body += para(run(f.dosen), { align: "center", single: true, after: 720 });
  if (logo) {
    const cx = 2286000; const cy = Math.round(cx * (logo.h / logo.w));
    body += para(`<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="Logo instansi"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="logo.${logo.ext}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`, { align: "center", single: true, after: 720 });
  }
  body += para(run("Disusun Oleh:"), { align: "center", single: true });
  f.penyusun.forEach(n => body += para(run(n), { align: "center", single: true }));
  if (f.nim) body += para(run("NIM. " + f.nim), { align: "center", single: true });
  body += para(run(""), { single: true, after: 720 });
  [("Fakultas " + f.fakultas.replace(/^fakultas\s+/i, "")), "Program Studi " + f.prodi, f.institusi, f.kota]
    .filter(Boolean).forEach(t => body += para(run(t.toUpperCase(), { bold: true }), { align: "center", single: true }));
  const kontak = [f.alamat, [f.telepon ? "Telp./Fax. " + f.telepon : "", f.kota, f.website ? "website : " + f.website : "", f.email ? "e-mail: " + f.email : ""].filter(Boolean).join(" ")].filter(Boolean);
  kontak.forEach(t => body += para(run(t, { size: 11 }), { align: "center", single: true }));
  body += `<w:p><w:pPr>${sectPr(false)}</w:pPr></w:p>`;
  // Daftar isi
  body += para(run("DAFTAR ISI", { bold: true }), { align: "center", after: 240 });
  secs.forEach(s => body += para(run(s.judul), { align: "left", single: true, after: 60 }));
  body += `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
  // Isi
  secs.forEach((s, idx) => {
    if (idx > 0) body += `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    body += para(run(s.judul.toUpperCase(), { bold: true }), { align: "center", after: 240 });
    // Daftar pustaka selalu disusun ulang sesuai gaya sitasi terpilih
    const isi = s.judul === "Daftar Pustaka" && (refs.length || dalilList.length)
      ? buildPustakaText(refs, dalilList, gaya, dalilList.length > 0) : s.isi;
    let inDalil = false;
    isi.split(/\n\s*\n|\n/).map(t => t.trim()).filter(Boolean).forEach(t => {
      if (/^\[(AYAT|HADIS)\]$/.test(t)) { inDalil = true; return; }
      if (/^\[\/(AYAT|HADIS)\]$/.test(t)) { inDalil = false; return; }
      // Blok dalil, atau baris yang didominasi huruf Arab, tampil kanan ke kiri
      const blok = t.match(/^\[(AYAT|HADIS)\]\s*([\s\S]*?)\s*\[\/\1\]$/);
      if (blok) body += arabPara(blok[2].trim());
      else if (inDalil || isArabicText(t)) body += arabPara(t);
      else if (/^[A-Z]\.\s/.test(t) && t.length < 90) body += para(run(t, { bold: true }), { align: "left", after: 60 });
      else if (s.judul === "Daftar Pustaka") body += para(run(t), { align: "left", single: true, after: 120 });
      else body += bodyPara(t, ctx);
    });
  });
  body += sectPr(true);
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}</w:body></w:document>`;
  const footnotesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
    `<w:footnote w:type="separator" w:id="0"><w:p><w:r><w:separator/></w:r></w:p></w:footnote>` +
    (gayaCatatanKaki(gaya)
      ? refs.map((r, i) => `<w:footnote w:id="${i + 1}"><w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/></w:pPr>${run(formatCatatanKaki(r, gaya), { size: 10 })}</w:p></w:footnote>`).join("") +
        dalilList.map((s, i) => `<w:footnote w:id="${refs.length + i + 1}"><w:p><w:pPr><w:spacing w:line="240" w:lineRule="auto"/></w:pPr>${run((/^QS\./i.test(s) ? "Al-Qur'an, " : "") + s + ".", { size: 10 })}</w:p></w:footnote>`).join("")
      : "") + `</w:footnotes>`;
  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rIdFootnotes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/>` +
    `<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>` +
    (logo ? `<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.${logo.ext}"/>` : "") + `</Relationships>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
    (logo ? `<Default Extension="${logo.ext}" ContentType="image/${logo.ext}"/>` : "") +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`;
  const files = [
    { name: "[Content_Types].xml", data: enc.encode(contentTypes) },
    { name: "_rels/.rels", data: enc.encode(rels) },
    { name: "word/document.xml", data: enc.encode(documentXml) },
    { name: "word/footnotes.xml", data: enc.encode(footnotesXml) },
    { name: "word/footer1.xml", data: enc.encode(footerXml) },
    { name: "word/_rels/document.xml.rels", data: enc.encode(docRels) }
  ];
  if (logo) files.push({ name: "word/media/logo." + logo.ext, data: logo.bytes });
  return zipStore(files);
}
$("btnDocx").addEventListener("click", () => {
  const f = formData(); const st = $("genStatus");
  if (!f.judul) { st.textContent = "Judul makalah wajib diisi dulu."; st.className = "status error"; return; }
  const secs = sections.length ? sections : [{ judul: "BAB I Pendahuluan", isi: "Isi makalah belum ditulis. Tekan Tulis makalah dengan AI dulu." }];
  const bytes = buildDocx(f, secs, chosenRefs(), logoData);
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "makalah-" + f.judul.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".docx";
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  st.className = "status"; st.textContent = "File Word diunduh. Buka di Microsoft Word atau WPS untuk memeriksa sampul dan catatan kakinya.";
});
renderCover(); renderRefs();
if (typeof module !== "undefined") module.exports = { buildDocx, zipStore, crc32, refLabel, dalilSources, isArabicText };
