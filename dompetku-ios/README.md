# DompetKu — aplikasi pencatatan keuangan pribadi

DompetKu adalah aplikasi React Native + Expo dengan tema biru muda. Fitur utama:

- Ringkasan total saldo dari semua sumber dana.
- Sumber dana: tunai, bank, e-wallet, tabungan, investasi, dan lainnya.
- Catatan pemasukan, pengeluaran, dan transfer antardompet.
- Anggaran bulanan per kategori, budget harian, sisa budget harian, dan hitungan jumlah transaksi per kategori.
- Catatan utang dan piutang, cicilan/pembayaran, status jatuh tempo, dan notifikasi lokal.
- Penyimpanan lokal menggunakan AsyncStorage.

## Memasukkan ke project Expo yang sudah ada

1. Cadangkan `App.tsx` lama.
2. Salin `App.tsx` dari paket ini ke root project Expo kamu (folder yang berisi `app.json` dan `package.json`).
3. Di terminal pada root project, jalankan:

   ```bash
   npx expo install @react-native-async-storage/async-storage expo-notifications
   ```

4. Pastikan `app.json` berisi `ios.bundleIdentifier` yang unik. Contoh:

   ```json
   {
     "expo": {
       "name": "DompetKu",
       "slug": "dompetku",
       "version": "1.0.0",
       "orientation": "portrait",
       "userInterfaceStyle": "light",
       "ios": {
         "supportsTablet": false,
         "bundleIdentifier": "com.namaanda.dompetku"
       },
       "plugins": ["expo-notifications"]
     }
   }
   ```

   Jika `app.json` sudah memiliki konfigurasi lain, gabungkan properti di atas, jangan menimpa konfigurasi yang diperlukan project.

5. Periksa dependency:

   ```bash
   npx expo-doctor
   ```

6. Jalankan:

   ```bash
   npx expo start --clear
   ```

## Notifikasi utang

Aplikasi meminta izin notifikasi saat pengguna menyimpan utang/piutang dengan pengingat aktif. Aplikasi menjadwalkan notifikasi lokal sehari sebelum dan pada tanggal jatuh tempo (pukul 09.00 waktu perangkat). Pastikan izin notifikasi DompetKu diaktifkan di Settings iPhone.

## Catatan penting tentang data

- Data disimpan di perangkat dengan AsyncStorage, bukan di server.
- AsyncStorage tidak terenkripsi. Jangan simpan PIN, password, nomor kartu penuh, atau kredensial bank.
- Tidak ada sinkronisasi otomatis antarperangkat dan belum ada fitur ekspor/impor cadangan.
- Transaksi harus dicatat manual; aplikasi tidak terhubung otomatis ke rekening bank.
- Saldo awal sumber dana adalah saldo saat pertama kali dicatat. Transaksi berikutnya akan menambah/mengurangi saldo.
- Hapus transaksi akan mengoreksi saldo dompet. Hapus anggaran tidak menghapus histori transaksi.
- Untuk pembayaran utang/piutang, gunakan tombol Bayar/Cicil atau Terima Pembayaran agar saldo dompet ikut disesuaikan. Tombol "Tandai lunas tanpa transaksi" hanya mengubah status catatan.

## Uji coba

Uji dulu di Expo Go jika versi Expo/fitur yang dipakai mendukungnya. Notifikasi lokal tersedia pada Expo Go menurut dokumentasi Expo, tetapi untuk build mandiri tetap lakukan pengujian ulang di aplikasi native hasil build.
