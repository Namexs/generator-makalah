# Generator Makalah

Situs statis mandiri untuk menyusun makalah format kampus di luar Muse. Bisa dibuka dari HP mana saja setelah dideploy.

## Isi

- `index.html`, `style.css`, `app.js`: seluruh situs, tanpa build step.
- `netlify.toml`: konfigurasi deploy Netlify, publish dari folder ini.

## Cara deploy ke Netlify

1. Buat repo GitHub baru, misalnya `generator-makalah`, lalu push isi folder ini.
2. Di Netlify pilih Add new site, Import an existing project, hubungkan repo tersebut. Build command kosong, publish directory `.` (sudah diatur di `netlify.toml`).
3. Setelah situs live, di Netlify buka Domain management, Add custom domain: `makalah.namexs.loc.cc`.
4. Di Yunamo, tambahkan record DNS CNAME `makalah` mengarah ke alamat Netlify situs ini, TTL 300. Jangan ubah record `@` dan `www` milik portofolio.
5. Tunggu sertifikat HTTPS aktif di Netlify, lalu buka `https://makalah.namexs.loc.cc`.

Alternatif tanpa GitHub: seret folder ini ke halaman deploy manual Netlify (Netlify Drop).

## Cara memasukkan kunci API Gemini

Fitur AI memakai kunci API Gemini milik pengguna sendiri, disimpan hanya di localStorage browser pengguna.

1. Buka https://aistudio.google.com/apikey dan login dengan akun Google.
2. Tekan Create API key, salin kuncinya.
3. Di situs ini tekan tombol Kunci API di kanan atas, tempel kunci, tekan Simpan kunci, lalu Tes kunci.
4. Jangan kirim kunci lewat chat ke siapa pun.

Tanpa kunci, pencarian jurnal Crossref dan DOAJ, upload PDF, pratinjau sampul, dan unduh Word tetap bisa dipakai. Yang butuh kunci hanya penulisan AI dan ringkasan metadata PDF.

## Catatan

- Pencarian jurnal memakai API terbuka Crossref dan DOAJ langsung dari browser.
- Upload PDF dibaca di browser memakai pdf.js dari CDN.
- File Word dibuat di browser sebagai paket .docx berisi sampul, daftar isi, isi bab, catatan kaki, dan nomor halaman.
- Pilihan "Sertakan ayat Al-Quran dan hadis" aktif secara bawaan untuk gaya PAI: AI menyisipkan ayat dan hadis relevan di BAB I dan BAB II lengkap teks Arab, terjemahan, dan sumbernya. Teks Arab tampil kanan ke kiri di pratinjau dan Word, sumbernya menjadi catatan kaki pada gaya Footnote dan Turabian.
- Gaya sitasi bisa dipilih: Footnote (catatan kaki biasa, bawaan), Turabian (catatan kaki dan bibliografi Turabian), APA (sitasi dalam teks penulis, tahun dan daftar pustaka APA), atau Bodynote (sitasi dalam teks penulis tahun: halaman, tanpa catatan kaki). Pilihan mengatur prompt AI, pratinjau, daftar pustaka, dan file Word.
- Periksa lagi isi, sitasi, dan daftar pustaka sebelum makalah dikumpulkan.
