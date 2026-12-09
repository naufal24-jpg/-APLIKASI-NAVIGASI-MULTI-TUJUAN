# GTA III: The Definitive Edition — Staunton Island GPS Navigator

Proyek 2 Mata Kuliah **Struktur Data dan Analisa Algoritma (EC234303)**.

Aplikasi web navigasi multi tujuan (mirip fitur multi-stop pada Grab/Gojek) yang menggunakan **peta resmi Staunton Island (pulau tengah Liberty City)** dan antarmuka **Pause Menu & GPS ala GTA III: The Definitive Edition**. Pengguna memilih 1 titik awal (*Start Waypoint*) dan beberapa titik tujuan (*Destination Waypoints*), lalu sistem menghitung rute mengikuti jaringan jalan aspal menggunakan **Graph**, **Algoritma Dijkstra**, dan **Greedy Algorithm**.

---

## Fitur Utama

1. **Peta Resmi Staunton Island (100% Offline)**
   - Menampilkan pulau tengah Liberty City (*Aspatria, Rockford, Liberty Campus, Fort Staunton, Belleville Park, Newport, Bedford Point, Torrington*) dengan **16 lokasi ikonik** dan **26 ruas jalan dua arah** berbobot jarak (meter).
   - Mendukung **Zoom (`+`/`-`/scroll)**, **Pan (drag saat zoom)**, **klik langsung pada blip lokasi**, **klik bebas di daratan peta** (otomatis *snap* ke persimpangan terdekat), serta pemilihan lewat dropdown.
   - Toggle **Bobot Graph** (atau tekan tombol `G`) untuk memunculkan/menyembunyikan seluruh sisi Graph dan angka jarak ruas di atas peta.
2. **Dua Mode Perhitungan Rute + Mode Bandingkan**
   - **Sesuai Urutan**: Mengunjungi titik tujuan persis sesuai urutan klik pengguna. Setiap segmen antar titik menggunakan **Dijkstra** untuk mengikuti jalan terpendek.
   - **Otomatis (Greedy Algorithm)**: Mengabaikan urutan klik pengguna. Dari posisi saat ini, aplikasi menghitung jarak Dijkstra ke seluruh tujuan yang belum dikunjungi, lalu selalu memilih tujuan paling dekat lebih dulu hingga selesai.
   - **Bandingkan Keduanya**: Menampilkan kedua rute sekaligus di peta (garis ungu *Definitive GPS* untuk Greedy, garis emas putus-putus untuk Sesuai Urutan) beserta selisih jarak dan persentase penghematan.
3. **Output Lengkap**
   - Garis rute GPS melengkung mengikuti aspal jalan Staunton Island.
   - Urutan kunjungan titik tujuan.
   - Rincian jarak tiap ruas, persimpangan jalan yang dilewati Dijkstra, serta jarak total (meter dan kilometer).
4. **Tab "BRIEF & GRAPH" (Persiapan Demo & EAS)**
   - Menampilkan **Adjacency List** langsung dari `js/graphData.js`.
   - Menampilkan **Log Keputusan Greedy & Dijkstra** langkah demi langkah pada rute yang sedang aktif.

---

## Cara Menjalankan

Aplikasi ini dibangun menggunakan **HTML, CSS, dan JavaScript murni** tanpa instalasi atau ketergantungan internet.

1. Unduh atau clone repository ini.
2. Buka file `index.html` langsung di browser (Chrome, Edge, atau Firefox).
3. Klik 1 titik awal dan minimal 2 titik tujuan di peta Staunton Island, atau klik tombol **"CONTOH MISI"** untuk langsung melihat perbandingan rute.

**Shortcut Keyboard (Pause Menu):**
- `G` : Tampilkan / sembunyikan Bobot Graph di peta
- `R` : Reset semua waypoint
- `+` / `-` : Perbesar / perkecil peta

---

## Struktur File

```text
gta3-portland-nav/
├── assets/
│   └── staunton-map.webp   # Peta resmi Staunton Island (Liberty City bagian tengah)
├── index.html              # Antarmuka Pause Menu GTA III Definitive Edition & peta SVG
├── style.css               # Tema HUD & Pause Menu GTA III Definitive Edition (responsif)
├── js/
│   ├── graphData.js        # 16 lokasi, 26 ruas jalan berbobot meter, dan buildAdjacencyList()
│   ├── algorithms.js       # Implementasi dijkstra(), runSequentialRoute(), dan runGreedyRoute()
│   └── app.js              # Interaksi peta, Zoom/Pan, snap waypoint, gambar rute GPS, dan UI
└── README.md               # Dokumentasi proyek
```

---

## Penjelasan Struktur Data & Algoritma

### 1. Graph Berbobot (Adjacency List)
File: `js/graphData.js`

Jalanan Staunton Island dimodelkan sebagai **Undirected Weighted Graph** $G = (V, E)$ dengan $|V| = 16$ simpul lokasi dan $|E| = 26$ sisi jalan berbobot jarak (meter), disimpan dalam bentuk **Adjacency List**:

```js
{
  safehouse: [
    { to: "stadium", weight: 550 },
    { to: "campus", weight: 320 },
    { to: "belleville_n", weight: 270 },
    { to: "lift_bridge", weight: 200 }
  ],
  ...
}
```

### 2. Algoritma Dijkstra (Jalur Terpendek Antar 2 Titik)
File: `js/algorithms.js` -> `dijkstra(graph, startId, endId)`

Menentukan jalur jalan paling pendek dari satu titik ke titik berikutnya:
1. Inisialisasi jarak seluruh simpul = `Infinity`, kecuali titik awal = `0`.
2. Ulangi selama masih ada simpul belum dikunjungi: pilih simpul dengan jarak sementara paling kecil, lalu relaksasi semua tetangganya (`jarakBaru = jarakSaatIni + bobotJalan`).
3. Rekonstruksi jalur jalan dari simpul tujuan mundur ke simpul awal.

### 3. Greedy Algorithm (Nearest Neighbor)
File: `js/algorithms.js` -> `runGreedyRoute(graph, startId, targetIds)`

Menentukan urutan kunjungan titik tujuan secara otomatis:
1. Mulai dari titik awal, simpan seluruh titik tujuan pada daftar `unvisited`.
2. Selama `unvisited` belum kosong, hitung jarak terpendek (`dijkstra`) dari posisi saat ini ke setiap titik di `unvisited`.
3. Pilih titik tujuan dengan jarak paling kecil (*greedy choice*), pindah ke titik tersebut, dan hapus dari `unvisited`.

---

## Contoh Perbandingan (Contoh Misi Staunton Island)

- **Titik Awal:** Belleville Safehouse
- **Urutan Pilihan Pengguna:** Kenji's Casino -> Liberty Stadium -> Callahan Bridge -> Love Media

| Mode | Urutan Kunjungan | Total Jarak |
|---|---|---|
| **Sesuai Urutan** | Belleville Safehouse -> Kenji's Casino -> Liberty Stadium -> Callahan Bridge -> Love Media | 4.580 m (4,58 km) |
| **Otomatis (Greedy)** | Belleville Safehouse -> Liberty Stadium -> Callahan Bridge -> Kenji's Casino -> Love Media | 2.540 m (2,54 km) |

Dengan mode **Otomatis (Greedy)**, rute menjadi **2.040 m (44,5%) lebih pendek**.
