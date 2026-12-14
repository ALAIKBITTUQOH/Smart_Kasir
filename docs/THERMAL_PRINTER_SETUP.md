# Panduan Perangkat & Integrasi Printer Thermal SmartKasir

SmartKasir mendukung pencetakan struk thermal **58 mm** dan **80 mm** melalui dua mekanisme:
1. **Browser CSS Print (`/receipts/[id]` + `@media print`)** — tersedia langsung tanpa driver tambahan.
2. **Integrasi ESC/POS (`src/lib/printer/escpos.ts`)** — tahap lanjutan untuk cetak senyap (*silent print*) dan pembukaan laci kasir otomatis.

---

## 1. Kebutuhan Perangkat Keras (Hardware)
- **Printer Thermal**:
  - Lebar kertas **58 mm** (32 karakter/baris, standar toko sembako) atau **80 mm** (48 karakter/baris).
  - Mendukung protokol standar **ESC/POS** (sebagian besar printer seperti Epson TM-T82/TM-T88, Xprinter XP-58/XP-80, Blueprint, Codeshop, Zonerich, Kassen).
- **Koneksi ke Perangkat Kasir**:
  - **USB Thermal**: Kabel USB-B ke USB-A/Type-C pada PC/Laptop Windows/Linux atau Tablet Android (via OTG).
  - **Bluetooth Thermal**: Bluetooth SPP (Serial Port Profile) untuk tablet/PC kasir.
- **Laci Kasir (Cash Drawer - Opsional)**:
  - Terhubung melalui port **RJ-11** di bagian belakang printer thermal. Perintah `ESC p` (`0x1B 0x70`) pada `buildEscPosReceiptBytes()` akan otomatis memicu solenoid laci saat pembayaran tunai.

---

## 2. Kebutuhan Perangkat Lunak & Browser
### Mode A: Browser Print (Aktif Saat Ini)
- Berfungsi di Chrome, Edge, atau Firefox.
- Pada dialog print browser:
  - Pilih printer thermal yang sudah terpasang driver OS-nya.
  - Atur **Paper Size**: `58mm` atau `80mm` sesuai pilihan di halaman struk.
  - Atur **Margins**: `None` / `Minimum`.
  - Nonaktifkan **Headers and footers** agar URL dan nomor halaman tidak ikut tercetak.

### Mode B: Direct Print ESC/POS (Tahap Lanjutan)
- **Wajib HTTPS**: Browser modern hanya mengizinkan **WebUSB API** dan **WebSerial API** pada konteks aman (`https://`, bawaan Vercel).
- **Browser yang Didukung**: Google Chrome atau Microsoft Edge (desktop Windows/Linux/macOS & Android untuk WebUSB).
- **Catatan Driver Windows (WebUSB)**:
  - Jika menggunakan WebUSB langsung di Windows, driver bawaan Windows Printer Spooler mungkin perlu diganti ke driver **WinUSB** (menggunakan Zadig) pada antarmuka USB printer, *atau* gunakan **WebSerial** untuk printer Bluetooth SPP/COM Port.
  - Alternatif tanpa mengganti driver Windows: memasang *Local Print Bridge* ringan (seperti QZ Tray) pada komputer kasir.

---

## 3. Cara Menguji Tanpa Printer Fisik Terhubung
1. Buka transaksi di `/pos` atau `/transactions`, lalu buka halaman struk khusus (`/receipts/[id]`).
2. Gunakan toggle **Kertas 58 mm** / **Kertas 80 mm** dan klik **Cetak Struk** -> pilih **Save as PDF** pada dialog print untuk memverifikasi layout tidak terpotong dan sidebar/navbar tersembunyi.
3. Klik tombol **Uji ESC/POS** pada halaman `/receipts/[id]` untuk memeriksa output teks rata-kolom, ukuran byte payload biner ESC/POS, serta status dukungan WebUSB/WebSerial pada browser kasir.
4. Jalankan unit test otomatis: `npx tsx --test tests/escpos.test.ts`.
