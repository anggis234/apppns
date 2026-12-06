# Backend (`BE`) — Project Structure

Modul Go (`apppns-be`) untuk backend aplikasi. Dokumen ini menjelaskan fungsi setiap folder dan alur dependensi agar mudah dipahami dan dikembangkan secara konsisten.

## Struktur Direktori

```text
BE/
├── main.go               # Entrypoint aplikasi (load config, init routes, start HTTP server)
├── go.mod                # Definisi module Go & dependencies
├── .env.example          # Template environment variables
├── .gitignore            # Aturan file/folder yang diabaikan Git
│
├── config/               # Konfigurasi aplikasi (env, server, database, third-party)
│   └── config.go
├── routes/               # Registrasi endpoint & mapping URL ke controller + middleware
│   └── routes.go
├── middleware/           # HTTP middleware (auth, logging, CORS, rate limit, recovery)
├── controller/           # HTTP handler: parsing request, validasi input, format response
│   ├── health.go
│   └── health_test.go
├── service/              # Business logic utama (dipanggil oleh controller)
├── models/               # Struct domain/entity, DTO request/response, dan representasi tabel
├── db/                   # Setup koneksi database, query/repository helpers, dan migrasi
│   └── migrations/       # File SQL migration (up/down)
├── utils/                # Helper/utility umum yang reusable lintas package
└── docs/                 # Dokumentasi API (OpenAPI/Swagger), diagram, atau catatan teknis
```

## Alur Request & Dependensi

```text
HTTP Request
   │
   ▼
routes/ ──► middleware/ ──► controller/ ──► service/ ──► db/ & models/
                                  │
                                  ▼
                            HTTP Response
```

- **`routes/`** hanya mendaftarkan path, method, middleware, dan meneruskan ke `controller/`.
- **`middleware/`** memproses request sebelum/sesudah `controller/` (misalnya autentikasi JWT, CORS, request logging).
- **`controller/`** menangani HTTP layer (decode JSON/query params, validasi dasar, panggil `service/`, tulis status code & JSON response). Hindari menaruh business logic kompleks di sini.
- **`service/`** berisi business logic dan orkestrasi transaksi/proses. Tidak bergantung langsung pada `net/http`.
- **`models/`** mendefinisikan struktur data (entity database, request/response payload).
- **`db/`** mengelola koneksi database, pool, dan akses data; **`db/migrations/`** menyimpan skema migrasi SQL.
- **`utils/`** berisi fungsi bantu murni (formatting, hashing, pagination helper, error wrapper, dll.) tanpa state bisnis.
- **`config/`** memuat konfigurasi dari environment variables atau file konfigurasi.
- **`docs/`** menyimpan dokumentasi API dan arsitektur.

## Menjalankan Aplikasi

```bash
go run .
```

Menjalankan test dan static check:

```bash
go vet ./...
go test ./...
```

