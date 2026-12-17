# Panduan Spin Random

Panduan untuk panitia acara Cellular World: dari menyiapkan data sampai mengundi pemenang di layar besar.

Ada dua bagian:

- **Panel admin** (`/admin`) untuk mengisi peserta, hadiah, dan tampilan. Dibuka dengan PIN panitia.
- **Layar undian** yang menghadap penonton. Dibuka lewat tombol **Buka layar undian** di panel admin.

> **Penting:** data tersimpan di browser yang dipakai untuk mengisinya. Siapkan acara langsung di komputer yang akan dipakai mengundi. Data tidak muncul di komputer lain, dan hilang bila data browser dihapus.

---

## 1. Buat acara

Buka menu pilihan acara di kiri atas, lalu pilih jenis undian:

| Jenis undian | Data peserta | Cocok untuk |
| --- | --- | --- |
| **Merdeka Run** | Nomor BIB dan nama | Acara lari. Hadiah diundi satu per satu. |
| **CFD** | Nama saja | 10 sampai 20 pemenang keluar sekaligus. |
| **Undian Biasa** | Nama saja | 1 sampai 5 pemenang tiap hadiah, nama tampil sangat besar. |

Setelah itu beri nama acara dan pilih template layarnya. Semuanya masih bisa diubah nanti.

Peserta, hadiah, pemenang, dan tampilan setiap acara tersimpan terpisah. Tombol **Salin** membuat acara baru dengan hadiah dan pengaturan yang sama, tetapi daftar peserta dan pemenangnya kosong.

Menu di samping kiri mengikuti urutan kerja: **1 Peserta**, **2 Hadiah**, **3 Aturan**, **4 Tampilan**, lalu **Pemenang**. Langkah yang sudah beres bertanda centang.

Halaman **Ringkasan** menampilkan layar undian seperti yang akan dilihat penonton, jumlah pemenang yang sudah diundi, dan satu tombol untuk langkah berikutnya.

## 2. Isi peserta

Ada dua cara:

- **Tempel daftar nama**, satu orang per baris, langsung dari WhatsApp atau Excel. Nomor urut seperti `1.` di depan nama dibuang otomatis. Untuk acara dengan BIB, tulis nomornya di depan: `1001 Budi Santoso`.
- **Ambil dari file Excel atau CSV.** Kolom nama dan BIB ditebak otomatis, lalu Anda cek sebelum menambahkan. File dengan beberapa sheet juga bisa.

Data yang sama dilewati. Matikan tanda hadir untuk orang yang tidak datang, supaya tidak ikut diundi. Tombol **Semua**, **Hadir**, dan **Absen** di atas daftar menyaring siapa yang tampil.

## 3. Isi hadiah

Isi nama hadiah, jumlah pemenang, sesi, dan gambar bila ada.

Khusus **CFD**, semua hadiah dalam satu sesi keluar dalam satu putaran:

- **Hadiahnya sama untuk semua:** isi satu hadiah, jumlah pemenang 10 sampai 20.
- **Hadiahnya berbeda:** tambahkan satu per satu di sesi yang sama. Nama hadiah tampil di bawah nama pemenangnya.

## 4. Cek aturan

Halaman **Aturan** berisi cara mengundi (per hadiah atau semua hadiah satu sesi sekaligus), lama mengacak, nomor BIB, dan boleh tidaknya menang lebih dari sekali.

## 5. Pilih tampilan

Halaman **Tampilan** punya empat template layar undian:

| Template layar | Ciri |
| --- | --- |
| **Merah Putih** | Layar terbelah dua, nama sangat besar tanpa kotak. |
| **Nomor Dada** | Pemenang tampil sebagai nomor dada lari. |
| **Papan Lampu** | Papan bioskop berbingkai lampu. |
| **Kupon** | Kupon warna-warni, enak untuk banyak pemenang. |

1. Klik template yang diinginkan. Contohnya langsung berubah.
2. Sesuaikan bila perlu:
   - **Gaya:** judul, paduan warna siap pakai atau warna sendiri, huruf, dan animasi.
   - **Latar & logo:** gambar (maks. 25 MB) atau video (maks. 200 MB) untuk latar, dan logo sendiri.
   - **Layar:** *Otomatis*, ukuran siap pakai, atau ukuran sendiri dalam piksel. Pakai *Piksel asli 1:1* bila videotron hanya mengambil sebagian monitor. *Nama per baris* mengatur berapa nama berjajar ke samping; jumlah pemenangnya sendiri diatur di **Hadiah**.
3. Atur jumlah pemenang di bawah contoh sesuai acara, lalu klik **Coba putar**. Percobaan ini tidak mencatat pemenang.
4. Klik **Simpan**.

Mau dipakai lagi di acara lain? Klik **Simpan template** dan beri nama. Template itu muncul di **Template saya**, juga saat membuat acara baru. Yang tersimpan hanya tampilannya, bukan judul, peserta, atau hadiah.

## 6. Mulai undian

1. Klik **Buka layar undian**, pindahkan ke layar penonton, lalu tekan **F11**.
2. Pilih hadiah dengan panah kiri dan kanan. **Lihat hadiah** menampilkan hadiahnya besar di layar.
3. Klik **Mulai acak**. Undian berhenti sendiri, atau klik **Berhenti** untuk menghentikannya lebih cepat.

**Pemenang tidak hadir?** Klik kotak namanya, lalu klik **Undi ulang**. Hanya kotak itu yang diundi lagi, pemenang lain tetap.

## 7. Ambil daftar pemenang

Pemenang tercatat otomatis di menu **Pemenang**, dan bisa dicari per nama atau per hadiah. Unduh sebagai CSV untuk Excel, atau cetak untuk ditandatangani. Lakukan ini setelah acara, karena data hanya ada di browser tersebut.

---

## Bagaimana pemenang ditentukan

Saat acakan dimulai, aplikasi mengumpulkan semua peserta yang hadir dan belum menang, mengacaknya, lalu mengambil sebanyak jumlah pemenang. Setiap orang punya peluang yang sama.

Nama yang berganti-ganti di layar hanya animasi. Menekan **Berhenti** lebih cepat atau lebih lambat tidak mengubah siapa yang menang.
