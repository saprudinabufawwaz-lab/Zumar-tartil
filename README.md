# Az Zumar — Dashboard Awal

Paket ini berisi:
- `index.html`: dashboard awal Super Admin Az Zumar tanpa sidebar kiri.
- `modules/zumar-smart-tartil/`: aplikasi Zumar Tartil asli yang ditempatkan sebagai modul.
  - Fungsi internal modul dipertahankan; hanya judul dokumen dan judul topbar diubah menjadi Zumar Smart Tartil.

## Perubahan dashboard
- Navigasi sidebar kiri dihilangkan; menu utama diakses melalui kartu pada beranda.
- Area sambutan memiliki tombol **Unggah gambar latar**.
- Gambar diproses menjadi ukuran yang lebih ringan, ditampilkan transparan, dan disimpan di IndexedDB browser.
- Tombol **Hapus gambar** mengembalikan latar bawaan.
- Tema Naharon dan Lailan tetap dapat dipilih.

## Menjalankan
Jalankan `index.html` melalui Live Server di VS Code. Jangan memindahkan `index.html` modul keluar dari foldernya karena file pendukung menggunakan path relatif.

## Catatan tahap awal
Menu selain Zumar Smart Tartil masih berupa rancangan navigasi/placeholder. Statistik belum dihubungkan ke Supabase. Dashboard belum menerapkan login dan otorisasi; jangan gunakan sebagai panel produksi sebelum integrasi autentikasi, peran, dan RLS selesai.
