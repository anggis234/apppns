---
description: Project architecture, directory structure, and coding standards for apppns Go backend (adapted from Anggis15/E-Commerce)
alwaysApply: true
---

# Project Conventions & Architecture

## 1. Tech Stack
- **Language**: Go (module `apppns-be` inside `BE/`)
- **Web Framework**: [Gin](https://gin-gonic.com/) (`github.com/gin-gonic/gin`)
- **ORM & Database**: [GORM](https://gorm.io/) (`gorm.io/gorm`) + MySQL (`gorm.io/driver/mysql`)
- **Authentication**: JWT (`github.com/golang-jwt/jwt`) & password hashing (`golang.org/x/crypto`)
- **API Documentation**: Swagger (`github.com/swaggo/swag`, `github.com/swaggo/gin-swagger`, `github.com/swaggo/files`)
- **Environment Management**: `.env` (managed with `github.com/joho/godotenv`)

## 2. Directory Structure
```text
apppns/
├── .agents/                    # Agent customizations (rules, skills, mcp_config.json)
│   └── rules/                  # Project-specific guidelines
│       └── project-conventions.md
└── BE/                         # Go Backend root (module: apppns-be)
    ├── main.go                 # Entrypoint: load .env, set SwaggerInfo, connect DB, start Gin router
    ├── go.mod                  # Go module & dependencies
    ├── .env.example            # Template environment variables
    ├── config/                 # Database connection (ConnectToDatabase) & app config
    ├── controller/             # Gin HTTP handlers, request binding/validation, Swagger annotations
    ├── db/                     # Database helpers & setup
    │   └── migrations/         # SQL migration files
    ├── docs/                   # Generated Swagger/OpenAPI documentation (docs.SwaggerInfo)
    ├── middleware/             # Gin middlewares (JWT auth, role guard, CORS, logging)
    ├── models/                 # GORM entity structs & request/response DTOs
    ├── routes/                 # Gin router setup (SetUpRouter), route grouping & Swagger endpoint
    ├── service/                # Core business logic & transaction orchestration
    └── utils/                  # Reusable helpers (GetEnv, JWT helpers, response helpers)
```

## 3. General Rules
1. **Layered Architecture**:
   - Follow the flow: `routes/` → `middleware/` → `controller/` → `service/` → `models/` & `db/`.
   - Keep `routes/` strictly for endpoint registration (`SetUpRouter(db)`) and middleware attachment.
   - Keep `controller/` focused on HTTP concerns (`*gin.Context`, JSON binding, status codes, Swagger comments). Delegate business logic to `service/`.
2. **Clean Imports & Naming**:
   - Use module-qualified imports (`apppns-be/config`, `apppns-be/controller`, `apppns-be/routes`, etc.).
   - Follow Go standard naming conventions (`PascalCase` for exported symbols, `camelCase` for unexported symbols).
3. **Environment Variables**:
   - Load environment variables via `godotenv` in `development` mode and read them using `utils.GetEnv(key, fallback)`.
   - Store secrets (DB credentials, JWT secrets, API keys) in `.env` and keep `.env.example` updated with non-sensitive defaults.
   - Never commit `.env` or credential files to version control (`.gitignore`).
4. **API Documentation & Error Handling**:
   - Add Swaggo annotations on controller handlers so `docs/` stays in sync with endpoints.
   - Always check and handle errors explicitly; return consistent JSON error responses with appropriate HTTP status codes.
5. **Database & Migrations**:
   - Define GORM models cleanly in `models/` and keep schema changes tracked in `db/migrations/`.
   - Close underlying `*sql.DB` cleanly in `main.go` using `defer sqlDb.Close()`.

