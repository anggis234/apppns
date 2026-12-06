# Product Requirements Document (PRD) - Backend System

**Nama Proyek:** Platform Tryout & Bimbel Ujian Seleksi Indonesia (Inspirasi: Privat Al Faiz)

**Versi Dokumen:** 2.1

**Tanggal:** 6 Desember 2026

**Status:** Draft / Siap Development

---

## 1. Ringkasan Eksekutif (Executive Summary)
Dokumen ini menjabarkan spesifikasi teknis dan fungsional untuk sistem **Backend** aplikasi platform persiapan ujian seleksi nasional dan instansi pemerintah di Indonesia (mengadopsi struktur kategori dan pengalaman pengguna seperti **privatalfaiz.id**). Platform mencakup kategori seleksi **SKD CPNS & Kedinasan, UTBK-SNBT, Ujian Mandiri, PPPK, dan Rekrutmen Bersama BUMN**.

Sistem backend dibangun menggunakan **Go (Golang)** dengan framework **Gin**, **GORM** untuk manajemen relasi database **PostgreSQL**, dan **Redis** sebagai *in-memory session store*.
* **Fase 1 (MVP):** Fokus pada portal beranda informatif (kategori program, paket unggulan, artikel, testimoni, FAQ), sistem autentikasi terpisah (**Peserta** & **Admin**), pendaftaran paket tryout secara **gratis**, dan *Exam Engine* berdurasi **100 menit (~100 soal)** berbasis Redis yang tahan terhadap gangguan koneksi maupun *refresh* browser.
* **Fase 2 (Monetisasi & Ekspansi):** Kesiapan penuh untuk penjualan paket satuan maupun *bundling* (misal: *"Bundling 3 TO SKD"*), kode promo/referral, pengerjaan ulang (*retake* untuk paket reguler vs *single-attempt* untuk sistem penilaian IRT), serta integrasi kelas online/video pembahasan.

---

## 2. Tujuan & Sasaran (Goals & Objectives)
1. **Struktur Katalog Seperti Privat Al Faiz:** Menyediakan pengelompokan program yang jelas di halaman beranda (SNBT, Ujian Mandiri, SKD, PPPK, BUMN) lengkap dengan dukungan paket satuan maupun *bundling* serta masa aktif paket.
2. **Ketahanan Sesi Ujian 100 Menit (Zero Data Loss):** Menggunakan Redis (`go-redis`) untuk menyimpan jawaban soal secara *real-time* selama 100 menit ujian berlangsung agar peserta tidak kehilangan progres jika sinyal terputus atau browser ter-*refresh* otomatis, lalu memindahkannya secara atomik ke PostgreSQL setelah di-submit.
3. **Pemisahan Hak Akses Ketat (RBAC):** Memisahkan peran **Peserta** (hanya melihat katalog, mendaftar, dan mengerjakan ujian) dengan **Admin** (input informasi/artikel, kelola kategori, paket tryout, bank soal, testimoni, FAQ, dan verifikasi pendaftaran).
4. **Monetization & Bundling Ready:** Merancang skema GORM sejak awal untuk mendukung transisi mulus dari pendaftaran gratis ke sistem pembayaran (*Payment Gateway*), paket *bundling*, dan kupon diskon tanpa merombak struktur tabel.

---

## 3. Peran Pengguna (User Roles & Permissions)

### 3.1. Pengunjung Umum (Guest - Tanpa Login / No Auth)
* Mengakses data halaman Beranda (*Landing Page*): daftar program ujian (SKD, SNBT, PPPK, BUMN, Ujian Mandiri), etalase paket tryout unggulan, testimoni alumni/peserta lulus, artikel tips ujian, dan daftar FAQ.
* Melakukan registrasi akun baru atau login.

### 3.2. Peserta (Participant - Auth Required)
* Login ke dashboard peserta.
* Melihat katalog lengkap paket tryout berdasarkan kategori program di halaman menu tryout.
* Mendaftar/mengklaim paket tryout (**Gratis** pada Fase 1).
* Mengerjakan soal tryout dengan batas waktu (standar **100 menit** untuk **~100 soal**), melihat rincian skor (TWK/TIU/TKP beserta status *Passing Grade*), peringkat nasional (*leaderboard*), dan pembahasan soal/video.

### 3.3. Admin (Administrator - Auth Required)
* Login dengan hak akses Administrator.
* Mengelola konten Beranda & Informasi: Artikel/Pengumuman jadwal seleksi, Testimoni peserta, dan FAQ.
* Mengelola Program/Kategori (SKD, SNBT, PPPK, BUMN, Ujian Mandiri), Paket Tryout (Satuan maupun *Bundling*), serta Bank Soal & Pembahasan.
* Memantau dan mengelola data pendaftaran peserta (aktifasi/blokir akses).

---

## 4. Kebutuhan Fungsional (Functional Requirements)

### 4.1. Modul Autentikasi & Pengguna (Auth & RBAC)
* **Registrasi Peserta:** Input nama lengkap, email unik, nomor WhatsApp, target ujian (misal: CPNS / SNBT), dan password (di-hash dengan `bcrypt`).
* **Login Multi-Role:** Menghasilkan JWT (`golang-jwt/jwt/v5`) berisi `user_id` dan `role` (`participant` atau `admin`).
* **Proteksi Route Gin:** Middleware `AuthRequired()` dan `AdminOnly()` untuk mengamankan seluruh endpoint manajemen di `/api/v1/admin/*`.

### 4.2. Modul Beranda, Informasi, Testimoni & FAQ (CMS)
Mengadopsi kelengkapan informasi pada halaman beranda `privatalfaiz.id`:
* **Program Kategori (`exam_categories`):** Menampilkan kartu program utama (SNBT, Ujian Mandiri, SKD, PPPK, BUMN) beserta tagline dan deskripsi singkat.
* **Artikel & Pengumuman (`announcements`):** Admin dapat mempublikasikan informasi jadwal seleksi resmi pemerintah maupun tips belajar.
* **Testimoni Peserta (`testimonials`):** Admin dapat menginput cerita kelulusan peserta (Nama, Skor SKD/UTBK, Instansi/PTN tujuan, kutipan testimoni) untuk ditampilkan di beranda.
* **Bantuan & FAQ (`faqs`):** Admin mengelola daftar pertanyaan yang sering diajukan (misal: *"Berapa kali tryout dapat dikerjakan?"*, *"Mengapa paket belum bisa diakses?"*).

### 4.3. Modul Manajemen Paket Tryout & Bundling
* **Tipe Paket:** Mendukung paket tunggal (*Single Tryout*) maupun paket gabungan (*Bundling*, misal: *"Bundling 3 TO SKD"* yang berisi 3 sub-paket ujian di dalamnya).
* **Aturan Pengerjaan & Penilaian:**
  * `is_retake_allowed` (`boolean`): Mengatur apakah paket bisa dikerjakan berulang kali (latihan reguler) atau hanya 1 kali pengerjaan (untuk tryout akbar / sistem penilaian IRT UTBK).
  * `scoring_type` (`standard`, `skd_cpns`, `irt_snbt`): Mendukung perhitungan skor spesifik (misalnya pada SKD CPNS: TWK/TIU benar +5 salah 0, TKP bobot 1-5, serta pengecekan ambang batas/*passing grade*).
  * `active_days` / `expires_at`: Masa aktif akses paket sejak peserta mendaftar.
* **Pengaturan Harga (Monetization-Ready):** Memiliki atribut `is_free` (`true` di Fase 1), `original_price`, `discount_price`, dan dukungan kode promo (`promo_codes`).

### 4.4. Modul Pendaftaran & Transaksi (Enrollment)
* **Fase 1 (Gratis):** Peserta memilih paket di menu tryout dan klik **"Daftar / Klaim Gratis"**. Sistem menjalankan `db.Transaction` GORM untuk membuat record di `transactions` (`amount = 0`, `status = 'paid'`, `payment_method = 'free_claim'`) dan langsung mengaktifkan akses pada tabel `enrollments`.
* **Fase 2 (Berbayar - Kesiapan Sistem):** Siap menerima *webhook* dari *Payment Gateway* (Midtrans/Xendit/QRIS) untuk mengubah status transaksi dari `pending` menjadi `paid` sebelum membuka akses di tabel `enrollments`.
* **Kontrol Admin:** Admin dapat melihat daftar peserta yang terdaftar per paket, melakukan *enrollment* manual, atau mencabut akses (`revoked`).

### 4.5. Modul Pengerjaan Ujian & Manajemen State Redis (Exam Engine)
Dirancang khusus untuk ujian berdurasi **100 menit** dengan jumlah sekitar **100 soal**:
1. **Memulai Ujian (`Start Exam`):**
   * Validasi status `enrollment` peserta masih `active` dan belum melewati masa berlaku paket.
   * Membuat record baru di PostgreSQL (`exam_attempts`) dengan `status = 'in_progress'`, `started_at = NOW()`, dan `expires_at = started_at + 100 menit`.
   * Menyimpan metadata sesi ke **Redis** (`exam_session:{attempt_id}`) dengan TTL `115 menit` (100 menit durasi + 15 menit buffer untuk *auto-submit*).
2. **Simpan Jawaban Real-Time ke Redis (`Save Answer`):**
   * Setiap peserta memilih opsi jawaban (A/B/C/D/E) atau menandai "Ragu-ragu", aplikasi mengirim request ke endpoint Gin.
   * Backend langsung menyimpan jawaban ke **Redis Hash** (`exam_answers:{attempt_id}`) tanpa membebani PostgreSQL dengan operasi *write* berulang kali.
3. **Ketahanan Sinyal Putus & Auto-Refresh Browser (`Resume / Sync`):**
   * Jika jaringan peserta terputus atau browser melakukan *refresh* otomatis di tengah pengerjaan, data jawaban di Redis tetap aman.
   * Saat browser kembali terhubung, frontend memanggil endpoint `/sync`. Backend memvalidasi waktu server (`NOW() < expires_at`), mengambil seluruh jawaban dari Redis (`HGetAll`), dan mengirimkannya kembali ke layar peserta beserta sisa detik waktu ujian yang akurat.
4. **Submit Selesai & Pembersihan Redis (`Submit / Auto-Submit`):**
   * Terjadi saat peserta menekan tombol **"Selesai Mengerjakan"** atau ketika waktu 100 menit habis (*server-side timeout*).
   * Backend membaca seluruh jawaban dari Redis (`exam_answers:{attempt_id}`).
   * Dalam satu transaksi GORM (`db.Transaction`):
     * Memasukkan seluruh jawaban ke tabel permanen `user_answers` menggunakan *bulk insert* (`CreateInBatches`).
     * Menghitung skor per subtes (misal: TWK, TIU, TKP), mengecek kelulusan *passing grade*, dan memperbarui `exam_attempts` menjadi `completed`.
   * **Hapus Data Redis:** Segera setelah transaksi PostgreSQL berhasil di-*commit*, backend menghapus key `exam_session:{attempt_id}` dan `exam_answers:{attempt_id}` dari Redis (`rdb.Del`).

---

## 5. Perancangan Database (GORM Relations) & Struktur Redis

### 5.1. Struktur Data Sementara (Redis via `go-redis`)
* **`exam_session:{attempt_id}` (String/JSON):** Menyimpan `user_id`, `package_id`, `started_at`, `expires_at` (Unix timestamp), `status`.
* **`exam_answers:{attempt_id}` (Hash):**
  * **Field:** `{question_id}`
  * **Value (JSON):** `{"selected_option_id": 105, "is_flagged": false, "answered_at": 1733451200}`

### 5.2. Relasi Model Database PostgreSQL (GORM)

#### 1. `users` (`User`)
* **Relasi GORM:** `HasMany` ke `Transaction`, `Enrollment`, `Announcement`.
* **Kolom:** `id` (`PK`), `full_name`, `email` (`uniqueIndex`), `password_hash`, `phone_number`, `target_exam` (CPNS/SNBT/PPPK/BUMN), `role` (`participant` | `admin`), `is_active`, `created_at`, `updated_at`.

#### 2. `exam_categories` (`ExamCategory`)
* **Relasi GORM:** `HasMany` ke `TryoutPackage`.
* **Kolom:** `id` (`PK`), `name` (SNBT, Ujian Mandiri, SKD, PPPK, BUMN), `slug` (`uniqueIndex`), `tagline` (misal: *"Ayo taklukkan Ujian SKD"*), `icon_url`, `sort_order`.

#### 3. `tryout_packages` (`TryoutPackage`)
* **Relasi GORM:** `BelongsTo` `ExamCategory`; `HasMany` ke `Question`, `Enrollment`, `Transaction`; mendukung *Self-Referencing* / tabel pivot `package_bundles` jika berupa paket *bundling*.
* **Kolom:** `id` (`PK`), `category_id` (`FK`), `title` (misal: *"TO SKD CPNS 2026 - Part 1"*), `slug` (`uniqueIndex`), `description`, `package_type` (`single` | `bundling`), `scoring_type` (`skd_cpns` | `irt_snbt` | `standard`), `total_questions` (default `100`), `duration_minutes` (default `100`), `is_retake_allowed` (`boolean`), `active_duration_days` (`int`), `is_free` (`boolean`, default `true`), `original_price` (`decimal`), `discount_price` (`decimal`), `status` (`draft` | `published` | `archived`), `created_at`.

#### 4. `questions` & `question_options` (`Question`, `QuestionOption`)
* **Relasi GORM:** `Question` `BelongsTo` `TryoutPackage` & `HasMany` `QuestionOption` (`OnDelete:CASCADE`).
* **`questions`:** `id` (`PK`), `package_id` (`FK`), `sub_category` (TWK, TIU, TKP, Penalaran Umum, dll.), `question_text`, `image_url`, `explanation_text`, `explanation_video_url` (kesiapan video pembahasan), `order_number`.
* **`question_options`:** `id` (`PK`), `question_id` (`FK`), `option_label` (A/B/C/D/E), `option_text`, `image_url`, `is_correct` (`boolean`), `score_weight` (`int` - bobot 0 s.d. 5).

#### 5. `promo_codes` (`PromoCode` - Kesiapan Monetisasi)
* **Kolom:** `id` (`PK`), `code` (`uniqueIndex`), `discount_type` (`percentage` | `fixed`), `discount_value` (`decimal`), `max_usage` (`int`), `used_count` (`int`), `valid_until` (`TIMESTAMPTZ`), `is_active` (`boolean`).

#### 6. `transactions` (`Transaction` - Kesiapan Monetisasi)
* **Relasi GORM:** `BelongsTo` `User`, `TryoutPackage`, dan `PromoCode` (Nullable); `HasOne` `Enrollment`.
* **Kolom:** `id` (`UUID`, `PK`), `user_id` (`FK`), `package_id` (`FK`), `promo_code_id` (`FK`, nullable), `amount` (`decimal`, `0` pada Fase 1), `status` (`pending` | `paid` | `failed` | `expired`), `payment_method` (`free_claim` | `qris` | `va`), `payment_gateway_ref` (`varchar`, nullable), `paid_at` (`TIMESTAMPTZ`).

#### 7. `enrollments` (`Enrollment`)
* **Relasi GORM:** `BelongsTo` `User`, `TryoutPackage`, `Transaction`; `HasMany` `ExamAttempt`.
* **Kolom:** `id` (`PK`), `user_id` (`FK`, `uniqueIndex:idx_user_pkg`), `package_id` (`FK`, `uniqueIndex:idx_user_pkg`), `transaction_id` (`FK`), `status` (`active` | `expired` | `revoked`), `enrolled_at`, `expired_at` (nullable jika aktif selamanya).

#### 8. `exam_attempts` & `user_answers` (`ExamAttempt`, `UserAnswer`)
* **Relasi GORM:** `ExamAttempt` `BelongsTo` `Enrollment` & `HasMany` `UserAnswer` (`OnDelete:CASCADE`).
* **`exam_attempts`:** `id` (`PK`), `enrollment_id` (`FK`), `started_at`, `expires_at`, `finished_at`, `total_score` (`decimal`), `subtest_scores` (`datatypes.JSON`, misal: `{"TWK": 95, "TIU": 120, "TKP": 195, "is_passed": true}`), `status` (`in_progress` | `completed`).
* **`user_answers`:** `id` (`PK`), `attempt_id` (`FK`), `question_id` (`FK`), `selected_option_id` (`FK`, nullable), `is_flagged` (`boolean`).

#### 9. `announcements`, `testimonials`, & `faqs` (Konten Beranda)
* **`announcements`:** `id`, `title`, `slug`, `content`, `thumbnail_url`, `tag`, `status` (`draft` | `published`), `created_by` (`FK`), `created_at`.
* **`testimonials`:** `id`, `student_name`, `achievement_badge` (misal: *"SKOR SKD 441"* atau *"LOLOS TEKNIK MESIN IPB"*), `content`, `avatar_url`, `is_featured` (`boolean`), `created_at`.
* **`faqs`:** `id`, `category` (`Layanan & Akun` | `Teknis Website` | `Tryout`), `question`, `answer`, `sort_order`.

---

## 6. Spesifikasi Endpoint API & Matriks Otorisasi (Gin Router)

Seluruh endpoint yang memerlukan autentikasi wajib menyertakan HTTP Header:
`Authorization: Bearer <access_token_jwt>`

### 6.1. Public / Beranda & Autentikasi (Tanpa Auth / No Auth)

| Method | Endpoint | Auth Required | Role / Akses | Deskripsi |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/v1/public/home` | **Tidak (Public)** | Semua Pengunjung | Mengambil data ringkasan beranda (kategori program, paket unggulan, testimoni, FAQ, artikel terbaru). |
| `GET` | `/api/v1/public/articles` | **Tidak (Public)** | Semua Pengunjung | Melihat daftar pengumuman jadwal seleksi & artikel tips belajar. |
| `GET` | `/api/v1/public/articles/:slug` | **Tidak (Public)** | Semua Pengunjung | Membaca detail artikel/informasi berdasarkan slug. |
| `POST` | `/api/v1/auth/register` | **Tidak (Public)** | Calon Peserta | Registrasi akun peserta baru. |
| `POST` | `/api/v1/auth/login` | **Tidak (Public)** | Peserta & Admin | Login untuk mendapatkan JWT Token dan informasi `role`. |
| `POST` | `/api/v1/webhooks/payment` | **Tidak (Signature Key)** | Payment Gateway | *(Fase 2)* Menerima callback pembayaran menggunakan verifikasi signature header. |

### 6.2. Profil & Katalog Peserta (Wajib Auth)

| Method | Endpoint | Auth Required | Role / Akses | Deskripsi |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/v1/auth/me` | **Ya (JWT)** | `participant` / `admin` | Mengambil profil user yang sedang login. |
| `GET` | `/api/v1/tryouts` | **Ya (JWT)** | `participant` | Melihat katalog paket tryout di menu tryout (filter `?category=skd` & search). |
| `GET` | `/api/v1/tryouts/:slug` | **Ya (JWT)** | `participant` | Melihat detail paket tryout, rincian subtes, durasi (100 menit), jumlah soal, dan status harga. |
| `POST` | `/api/v1/tryouts/:id/enroll` | **Ya (JWT)** | `participant` | Mendaftar/klaim paket tryout (Gratis di Fase 1; mendukung `promo_code` di Fase 2). |
| `GET` | `/api/v1/my-tryouts` | **Ya (JWT)** | `participant` | Melihat daftar paket yang sudah didaftari peserta beserta riwayat percobaan ujian. |
| `GET` | `/api/v1/tryouts/:id/leaderboard` | **Ya (JWT)** | `participant` | Melihat peringkat nasional peserta pada paket tryout tertentu. |

### 6.3. Exam Engine / Pengerjaan Ujian 100 Menit (Wajib Auth - Peserta)

| Method | Endpoint | Auth Required | Role / Akses | Deskripsi |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/v1/exams/:enrollment_id/start` | **Ya (JWT)** | `participant` | Memulai sesi tryout (buat `exam_attempts` di PostgreSQL & inisialisasi sesi di Redis). |
| `GET` | `/api/v1/exams/:attempt_id/sync` | **Ya (JWT)** | `participant` | Mengambil soal + jawaban tersimpan di Redis + sisa waktu server (saat mulai / *refresh* browser). |
| `POST` | `/api/v1/exams/:attempt_id/answer` | **Ya (JWT)** | `participant` | Menyimpan jawaban soal atau tanda ragu-ragu secara *real-time* ke **Redis**. |
| `POST` | `/api/v1/exams/:attempt_id/submit` | **Ya (JWT)** | `participant` | Selesai ujian: memindahkan data Redis ke PostgreSQL, hitung skor, dan hapus key Redis. |
| `GET` | `/api/v1/exams/:attempt_id/result` | **Ya (JWT)** | `participant` | Melihat rapor hasil tryout (skor TWK/TIU/TKP, status passing grade, dan pembahasan). |

### 6.4. Manajemen Konten & Administrasi (Wajib Auth - Admin Only)

| Method | Endpoint | Auth Required | Role / Akses | Deskripsi |
| :--- | :--- | :---: | :--- | :--- |
| `CRUD` | `/api/v1/admin/categories` | **Ya (JWT)** | `admin` | Kelola kategori program (SKD, SNBT, PPPK, BUMN, Ujian Mandiri). |
| `CRUD` | `/api/v1/admin/tryouts` | **Ya (JWT)** | `admin` | Kelola paket tryout (durasi, jumlah soal, *bundling*, tipe penilaian, `is_free`, `price`). |
| `CRUD` | `/api/v1/admin/tryouts/:id/questions` | **Ya (JWT)** | `admin` | Kelola bank soal, gambar soal, bobot opsi (1-5), dan teks/video pembahasan. |
| `CRUD` | `/api/v1/admin/articles` | **Ya (JWT)** | `admin` | Kelola informasi/artikel pengumuman di beranda. |
| `CRUD` | `/api/v1/admin/testimonials` | **Ya (JWT)** | `admin` | Kelola testimoni kelulusan peserta di beranda. |
| `CRUD` | `/api/v1/admin/faqs` | **Ya (JWT)** | `admin` | Kelola daftar pertanyaan & jawaban (FAQ) di beranda. |
| `CRUD` | `/api/v1/admin/promo-codes` | **Ya (JWT)** | `admin` | *(Fase 2)* Kelola kode promo/diskon paket tryout. |
| `GET` | `/api/v1/admin/enrollments` | **Ya (JWT)** | `admin` | Memantau seluruh data pendaftaran peserta (filter per paket & status). |
| `PATCH` | `/api/v1/admin/enrollments/:id/status` | **Ya (JWT)** | `admin` | Mengubah status akses peserta (`active` / `revoked`) atau aktivasi manual. |

---

## 7. Kebutuhan Non-Fungsional & Arsitektur Teknis Go

1. **Struktur Direktori Proyek Go (Clean Architecture):**
   * `cmd/api/main.go` — Setup Gin, koneksi PostgreSQL (GORM), Redis, dan menjalankan Background Worker.
   * `internal/models/` — Definisi struct GORM dan relasi antar tabel.
   * `internal/dto/` — Request/Response structs (memastikan field sensitif seperti kunci jawaban tidak bocor saat ujian berlangsung).
   * `internal/repository/` — Layer akses PostgreSQL (GORM) dan Redis (`go-redis`).
   * `internal/service/` — Logika bisnis (kalkulasi skor SKD/IRT, validasi waktu 100 menit, migrasi Redis ke PostgreSQL).
   * `internal/handler/` — Controller HTTP Gin.
   * `internal/middleware/` — JWT Auth (`AuthRequired`), RBAC (`AdminOnly` & `ParticipantOnly`), CORS, dan Rate Limiting.
   * `internal/worker/` — Goroutine background worker untuk *auto-submit* ujian yang kedaluwarsa.

2. **Persistensi Redis & Auto-Submit Worker:**
   * Redis diaktifkan dengan mode **AOF (`appendonly yes`)** untuk mencegah kehilangan data jawaban sementara jika server mengalami *restart*.
   * *Goroutine* dengan `time.Ticker` (setiap 1 menit) memeriksa sesi `in_progress` di PostgreSQL yang telah melewati `expires_at` (100 menit), kemudian memanggil fungsi `SubmitExam()` agar jawaban di Redis tetap tersimpan ke PostgreSQL dan key Redis dibersihkan.

3. **Akurasi Waktu Server:**
   * Semua perhitungan sisa waktu ujian mengacu pada waktu server (`time.Now().UTC()`). Endpoint `POST /answer` akan menolak input jika waktu server telah melewati `expires_at` (dengan toleransi latensi maksimal 5 detik).