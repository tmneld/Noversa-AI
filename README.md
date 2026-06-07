<div align="center">

<img src="artifacts/pdf-assistant/public/images/noversa-logo.png" alt="Noversa AI Logo" width="120" />

# Noversa AI Platform

**One platform. Three intelligent tools. Zero friction.**

An integrated AI-powered academic and productivity platform built to eliminate the three biggest pain points in modern knowledge work — document chaos, scientific writing barriers, and cognitive overload.

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://www.python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![OpenAI](https://img.shields.io/badge/OpenAI-GPT--5.2-412991?logo=openai&logoColor=white)](https://openai.com)
[![Azure](https://img.shields.io/badge/Azure-AI_Services-0089D6?logo=microsoftazure&logoColor=white)](https://azure.microsoft.com)
[![Expo](https://img.shields.io/badge/Expo-SDK_52-000020?logo=expo&logoColor=white)](https://expo.dev)
[![pnpm](https://img.shields.io/badge/pnpm-9-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

</div>

---

## Table of Contents

- [The Problem](#-the-problem)
- [The Solution](#-the-solution)
- [Platform Architecture](#-platform-architecture)
- [Module 1 — Noversa Chat](#-module-1--noversa-chat)
- [Module 2 — Noversa LaTeX](#-module-2--noversa-latex)
- [Module 3 — Noversa CalmFlow](#-module-3--noversa-calmflow)
- [Mobile App](#-mobile-app)
- [Database Schema](#-database-schema)
- [API Reference](#-api-reference)
- [Security Architecture](#-security-architecture)
- [Infrastructure](#-infrastructure)
- [Tech Stack](#-tech-stack)
- [Quick Start](#-quick-start)
- [Environment Variables](#-environment-variables)
- [Project Structure](#-project-structure)
- [Roadmap](#-roadmap)

---

## 🎯 The Problem

Modern students, researchers, and knowledge workers face three distinct but interconnected problems.

### Problem 1 — Document Fragmentation
To handle everyday document tasks — compress a PDF, merge files, add a password, convert Word to PDF — users juggle **10+ separate tools** across different websites, each with different UIs, privacy risks, and no memory of previous work.

### Problem 2 — Scientific Writing is Broken
**LaTeX** is the gold standard for academic writing, but requires installing a full TeX distribution (1–4 GB), learning command-line tools, and configuring editors — a barrier that pushes most students toward inferior Word alternatives where equations degrade and real-time collaboration is impossible.

### Problem 3 — Cognitive Overload has No Tooling
**ADHD, dyslexia, and anxiety** affect over 15% of the global population, yet almost no productivity tool is designed for their needs. Dense academic text, overwhelming task lists, and information fatigue cause disengagement — not because of ability, but because the tools were never built for the way these users think.

---

## 💡 The Solution

Noversa AI is a **unified, full-stack platform** with three purpose-built modules, each solving one of these problems through AI, modern cloud infrastructure, and research-backed UX design.

| Module | Problem Solved | Core Innovation |
|---|---|---|
| 🤖 **Noversa Chat** | Document fragmentation | GPT-5.2 intent detection + 25-tool processing pipeline |
| 📝 **Noversa LaTeX** | Scientific writing barriers | Browser-based LaTeX + Yjs CRDT real-time collaboration |
| 🧠 **Noversa CalmFlow** | Cognitive overload | Azure AI stack + Bionic Reading + Pebble AI companion |

---

## 🏗️ Platform Architecture

### High-Level System Overview

```mermaid
graph TB
    subgraph Clients["Client Layer"]
        WC["🌐 Noversa Chat<br/>React + Vite"]
        WL["📝 Noversa LaTeX<br/>React + Monaco"]
        WCF["🧠 Noversa CalmFlow<br/>React + Redux"]
        MOB["📱 Mobile App<br/>Expo / React Native"]
    end

    subgraph Proxy["Reverse Proxy (mTLS)"]
        RP["Path-Based Router<br/>/ → Chat<br/>/latex/ → LaTeX<br/>/clarity/ → CalmFlow"]
    end

    subgraph Backend["Backend Layer"]
        API["⚙️ Node.js API Server<br/>Express 5 + Drizzle ORM<br/>pino logging"]
        PY["🐍 FastAPI Server<br/>Python 3.11<br/>Pydantic v2"]
        YJS["🔄 Yjs WebSocket<br/>CRDT Collaboration<br/>Presence Awareness"]
    end

    subgraph Data["Data Layer"]
        PG[("🐘 PostgreSQL 16<br/>Users · Files · Jobs<br/>Sessions · LaTeX Docs")]
        JOBS["⚡ Job Scheduler<br/>Background Processing<br/>File TTL cleanup"]
    end

    subgraph AICloud["AI & Cloud Services"]
        OAI["🤖 OpenAI GPT-5.2<br/>Intent Detection<br/>Document Q&A"]
        AZ_OAI["☁️ Azure OpenAI GPT-4o<br/>Pebble AI Companion<br/>Task Decomposition"]
        AZ_SPEECH["🔊 Azure Speech<br/>TTS — 4 Languages"]
        AZ_DOC["📄 Azure Doc Intelligence<br/>PDF/DOCX Parsing"]
        AZ_SAFETY["🛡️ Azure Content Safety<br/>Cognitive Safety Filter"]
        AZ_BLOB["💾 Azure Blob Storage<br/>Document Archival"]
        AZ_INSIGHTS["📊 Azure App Insights<br/>Telemetry & Monitoring"]
    end

    WC & WL & WCF & MOB --> RP
    RP --> API
    RP --> PY
    API --> YJS
    API --> PG
    API --> JOBS
    API --> OAI
    PY --> PG
    PY --> AZ_OAI
    PY --> AZ_SPEECH
    PY --> AZ_DOC
    PY --> AZ_SAFETY
    PY --> AZ_BLOB
    PY --> AZ_INSIGHTS

    style Clients fill:#1e3a5f,color:#fff
    style Backend fill:#1a4731,color:#fff
    style Data fill:#4a1942,color:#fff
    style AICloud fill:#4a3000,color:#fff
    style Proxy fill:#2d2d2d,color:#fff
```

### AI Document Processing Pipeline

```mermaid
flowchart LR
    U(["👤 User<br/>Message"])
    GPT["🧠 GPT-5.2<br/>Intent Detection<br/>DECISION TABLE"]
    PARSE["⚙️ Protocol Parser<br/>[TOOL_READY] block<br/>JSON extraction"]
    QUEUE[("📋 Job Queue<br/>PostgreSQL<br/>jobs table")]
    PROC["🔧 Processor<br/>pdf-lib · sharp<br/>Tesseract · LibreOffice<br/>Chromium"]
    SSE["📡 SSE Stream<br/>Real-time status<br/>to client"]
    OUT(["📥 Output File<br/>Download ready"])

    U -->|Natural language| GPT
    GPT -->|Structured tool call| PARSE
    PARSE -->|tool_id + params| QUEUE
    QUEUE -->|Dispatch| PROC
    PROC -->|Status updates| SSE
    PROC -->|Output| OUT
    SSE -->|Live feedback| U

    style GPT fill:#412991,color:#fff
    style PROC fill:#1a4731,color:#fff
    style QUEUE fill:#4a1942,color:#fff
```

### Real-Time LaTeX Collaboration (Yjs CRDT)

```mermaid
sequenceDiagram
    participant A as 👤 Author A
    participant WS as 🔄 Yjs WebSocket Server
    participant DB as 🐘 PostgreSQL
    participant B as 👤 Author B

    A->>WS: Connect (noversa.sid cookie)
    WS->>WS: Verify HMAC signature
    WS->>DB: Load yjs_state (base64 CRDT)
    DB-->>WS: Binary snapshot
    WS-->>A: Sync Step 1 (state vector)
    A-->>WS: Sync Step 2 (missing updates)

    B->>WS: Connect + authenticate
    WS-->>B: Full CRDT state

    A->>WS: Edit (Y.Doc update)
    WS->>B: Broadcast update
    WS->>WS: Debounce 2000ms
    WS->>DB: Persist yjs_state

    B->>WS: Edit (concurrent, no conflict)
    WS->>A: Broadcast update
    Note over A,B: CRDTs guarantee convergence<br/>No central lock, no conflicts
```

### CalmFlow Request Flow

```mermaid
flowchart TD
    REQ(["📨 Client Request"])
    ID["🔑 Identity Resolution<br/>1. noversa.sid cookie<br/>2. X-User-Id header (UUID only)<br/>3. Fallback: anon:default"]
    SAFETY["🛡️ Azure Content Safety<br/>Check cognitive pressure signals:<br/>urgency · guilt · alarm · shame"]

    FLAG{"Content<br/>flagged?"}
    SOFT["✏️ Soften content<br/>HTTP 200 calm response<br/>(never a red error)"]
    ROUTE["🚦 Route Handler<br/>chat · decompose · summarise<br/>highlights · smart-plan"]

    AZ_OAI["☁️ Azure OpenAI GPT-4o<br/>###ACTIONS protocol<br/>Pebble AI persona"]
    ACTIONS["⚡ UI Actions<br/>create_task · start_timer<br/>open_document"]
    DB[("🐘 PostgreSQL<br/>JSONB tables")]

    REQ --> ID --> SAFETY --> FLAG
    FLAG -->|Yes| SOFT
    FLAG -->|No| ROUTE
    ROUTE --> AZ_OAI
    AZ_OAI --> ACTIONS
    AZ_OAI --> DB

    style SAFETY fill:#8B0000,color:#fff
    style SOFT fill:#2d4a1e,color:#fff
    style AZ_OAI fill:#412991,color:#fff
```

### Authentication & Session Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Proxy as Reverse Proxy
    participant Node as Node.js API
    participant FastAPI as Python FastAPI
    participant PG as PostgreSQL

    Browser->>Proxy: POST /api/auth/login
    Proxy->>Node: Forward request
    Node->>PG: bcrypt.compare(password, hash)
    PG-->>Node: Match ✓
    Node->>PG: INSERT sessions (connect-pg-simple)
    Node-->>Browser: Set-Cookie: noversa.sid (httpOnly, sameSite=lax, signed)

    Browser->>Proxy: POST /api/chat (with cookie)
    Proxy->>FastAPI: Forward request
    FastAPI->>FastAPI: Decode signed noversa.sid
    FastAPI->>PG: SELECT user_id FROM sessions
    PG-->>FastAPI: user_id resolved ✓
    FastAPI-->>Browser: Streaming SSE response
```

---

## 🤖 Module 1 — Noversa Chat

### What it does
A **conversational AI interface** for document and file processing. Type what you need in plain language — the AI detects the intent, collects files, processes them, and delivers results within the chat thread.

### Supported Operations

| Category | Operations |
|---|---|
| **PDF** | Compress (Light/Balanced/Maximum), Merge, Split, Rotate (90°/180°/270°), Extract Pages, Delete Pages |
| **PDF Security** | Protect (add password), Unlock (remove password), Watermark, Add Page Numbers |
| **Conversion** | Word → PDF, Excel → PDF, PowerPoint → PDF, Image → PDF |
| **Extraction** | OCR text extraction from scanned PDFs and images |
| **Rendering** | HTML → PDF (Chromium headless, full CSS support) |

### Features

- **Natural Language Intent Detection** — GPT-5.2 parses free-form requests against a structured decision table; extracts tool, parameters, and required files in one inference call
- **`[TOOL_READY]` Protocol** — Custom structured text block in AI response, parsed to a concrete job descriptor — more resilient than function-calling JSON schemas
- **Async Job Queue** — PostgreSQL-backed status machine: `queued → processing → completed | failed`
- **Real-Time SSE Streaming** — Status updates pushed to the client as jobs progress
- **Persistent Conversation History** — Full chat threads with inline file cards and job status
- **File Manager** — Upload history, re-download outputs, tag files, organize in folders
- **Full-Text Search** — GIN-indexed FTS across file names, tags, and OCR-extracted text
- **File Sharing** — Shareable links with optional bcrypt-hashed password and expiry date
- **Annotations** — Highlights, sticky notes, threaded comments on uploaded files
- **Team Workspaces** — Organizations, teams, RBAC (Owner / Admin / Editor / Viewer)
- **Dashboard Analytics** — Job counts, tool usage breakdown, storage consumed
- **File Versioning** — `parent_file_id` reference chain tracks processing history

---

## 📝 Module 2 — Noversa LaTeX

### What it does
Full LaTeX authoring in the browser — **no installation, no TeX distribution**. Multiple authors edit simultaneously with conflict-free real-time merging via Yjs CRDTs.

### Features

- **Monaco Editor** — VS Code's engine with full LaTeX syntax highlighting, bracket matching, and multi-cursor editing
- **Live Side-by-Side Preview** — KaTeX renders inline math instantly; full PDF preview compiles on save
- **Real-Time Collaboration** — Yjs CRDT over WebSockets; presence indicators show cursors and usernames of active co-authors
- **Conflict-Free Merging** — CRDTs guarantee document convergence without locking or central authority, resilient to network partitions
- **CRDT Persistence** — Binary Yjs state snapshot saved to PostgreSQL (`yjs_state` column) with 2-second debounce; documents resume exactly where left off
- **AI LaTeX Assistant** — GPT-powered generation from plain English, error explanation, BibTeX formatting, and code suggestions
- **OMML Export** — Equations exported as Word-compatible OMML (LaTeX → MathML → OMML pipeline via custom XSLT transformer)
- **Multiple Export Formats** — PDF, DOCX, ZIP (LaTeX source + compiled PDF)
- **Document Templates** — Article, IEEE paper, technical report, Beamer presentation
- **Version History** — Snapshot and restore previous states
- **Share Links** — Per-document read-only or edit-access tokens

### Settings & Configuration

- Editor theme (light / dark / high-contrast), font size, tab width, line height
- Auto-save interval and compilation trigger (on-save vs. manual)
- Default export format and paper size (A4 / Letter / Legal)
- Collaboration invite management (invite by email, revoke access)

---

## 🧠 Module 3 — Noversa CalmFlow

### What it does
A reading and focus environment designed for users with **ADHD, dyslexia, anxiety, or anyone experiencing cognitive overload**. Every feature is grounded in peer-reviewed cognitive science and accessibility research.

### Features

- **Bionic Reading Mode** — Bolds the morphological root of each word (30–60% of characters, tuned by word length). Reduces eye regression and improves reading speed and comprehension for dyslexic and ADHD users. Intensity: Off / Light / Full
- **Pebble AI Companion** — Empathetic conversational AI on Azure OpenAI GPT-4o with a 12-block system prompt enforcing non-judgment and cognitive scaffolding. Uses `###ACTIONS` protocol to trigger UI actions (create task, start timer) from natural language
- **Goal Decomposer** — Breaks large goals into concrete `TaskStep` items with time estimates, priority tiers (High / Medium / Low), and actionable descriptions
- **Smart Planner** — Greedy time-budget scheduler: given available time, selects the optimal task set by priority and estimated duration
- **Pomodoro Focus Timer** — Configurable work/break/long-break intervals, session history, daily goal tracking, and motivational feedback
- **AI Text-to-Speech** — Multilingual read-aloud via Azure Speech Services: Arabic 🇸🇦, English 🇬🇧, French 🇫🇷, Spanish 🇪🇸 — with voice, speed (0.5×–2×), and pitch selection
- **Document Upload & Parsing** — PDF/DOCX processed by Azure AI Document Intelligence (prebuilt-read model, preserves heading/table/paragraph structure), rendered in calm readable format with Bionic Reading applied
- **Content Safety Filter** — Azure Content Safety screens for cognitive pressure signals (urgency, guilt, alarm, shame). Returns HTTP 200 with softened content — **never a blocking error**
- **Highlight Tiers** — AI extracts High/Medium/Low priority sections from documents to reduce information overload
- **Summarise Mode** — SSE-streamed simplification of dense academic text
- **Azure App Insights** — Telemetry, feature usage events, and session analytics

### Settings & Configuration

- **Reading** — Font (Lexend / system), size, line spacing, contrast, Bionic Reading intensity
- **Focus** — Pomodoro work/break/long-break durations (minutes), daily session goal
- **TTS** — Voice gender, language, speech rate (0.5×–2×), pitch
- **Accessibility** — Reduced motion mode, high-contrast toggle, colour theme (Light / Dark / Soft Pastel)
- **Notifications** — Calm nudges vs. fully silent mode
- **Privacy** — Export all data, delete account

---

## 📱 Mobile App

Built with **Expo SDK 52 / React Native**, sharing API contracts with the web platform while using native device capabilities:

- Native camera — scan physical documents directly to PDF
- Push notifications — job completion alerts when processing finishes in background
- Offline CalmFlow — reading sessions and Pomodoro timer work without internet
- Biometric authentication — Face ID / fingerprint login
- Share sheet — share any PDF from any iOS/Android app directly into Noversa Chat

---

## 🗄️ Database Schema

```mermaid
erDiagram
    users {
        serial id PK
        text email UK
        text password_hash
        text name
        enum role
        text avatar_url
        enum plan
        timestamp plan_expires_at
    }

    files {
        serial id PK
        int user_id FK
        int team_id FK
        text original_name
        text stored_name
        text[] tags
        bigint size_bytes
        text mime_type
        text extracted_text
        enum indexing_status
        int parent_file_id FK
    }

    jobs {
        serial id PK
        int user_id FK
        text tool_id
        enum status
        int input_file_id FK
        int output_file_id FK
        jsonb parameters
        text error_message
        timestamp created_at
    }

    conversations {
        serial id PK
        int user_id FK
        text title
    }

    messages {
        serial id PK
        int conversation_id FK
        enum role
        text content
        timestamp created_at
    }

    latex_documents {
        serial id PK
        int user_id FK
        text title
        text content
        text yjs_state
        uuid share_token UK
    }

    file_shares {
        serial id PK
        int file_id FK
        text share_token UK
        text password_hash
        timestamp expires_at
        int shared_with_user_id FK
    }

    organizations {
        serial id PK
        text name
        text slug UK
        int seat_count
    }

    teams {
        serial id PK
        int org_id FK
        text name
    }

    org_memberships {
        int user_id FK
        int org_id FK
        enum role
    }

    users ||--o{ files : "owns"
    users ||--o{ jobs : "creates"
    users ||--o{ conversations : "has"
    conversations ||--o{ messages : "contains"
    users ||--o{ latex_documents : "authors"
    files ||--o{ file_shares : "shared via"
    files ||--o{ jobs : "processed by"
    jobs ||--o| files : "outputs"
    organizations ||--o{ teams : "has"
    organizations ||--o{ org_memberships : "members"
    teams ||--o{ files : "owns"
```

### CalmFlow JSONB Tables

| Table | Key Columns | JSONB Content |
|---|---|---|
| `clarity_preferences` | `user_id` | `{ font, fontSize, lineSpacing, bionicIntensity, theme, reducedMotion }` |
| `clarity_sessions` | `user_id`, `created_at` | `{ pomodoroState, workDuration, breakDuration, completedSessions }` |
| `clarity_conversations` | `user_id` | `[ { role, content, timestamp, actions[] } ]` |
| `clarity_documents` | `user_id`, `doc_hash` | `{ title, sections[], highlights[], summary }` |
| `clarity_tasks` | `user_id` | `[ { id, title, priority, steps[], estimatedMinutes, completed } ]` |

---

## 🔌 API Reference

### Authentication

| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | ❌ | Create account |
| `POST` | `/api/auth/login` | ❌ | Login → sets session cookie |
| `POST` | `/api/auth/logout` | ✅ | Invalidate session |
| `GET` | `/api/auth/me` | ✅ | Get current user |
| `POST` | `/api/auth/change-password` | ✅ | Change password |

### Files

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/files` | List files (paginated, filter by tag/folder) |
| `POST` | `/api/files` | Upload file (multipart/form-data) |
| `GET` | `/api/files/search` | Full-text search (GIN index) |
| `PATCH` | `/api/files/:id` | Update metadata, tags, display name |
| `DELETE` | `/api/files/:id` | Delete file and stored object |
| `GET` | `/api/files/:id/download` | Download original or processed file |
| `POST` | `/api/files/zip` | Stream ZIP archive of multiple files |
| `POST` | `/api/files/:id/shares` | Create share link (optional password + expiry) |
| `GET` | `/api/files/shared-with-me` | List files shared with current user |

### Jobs

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/jobs` | List jobs (filter by status, tool) |
| `POST` | `/api/jobs` | Create job (tool_id + params + input file) |
| `GET` | `/api/jobs/:id` | Poll status + get output file reference |

### AI Conversations

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/openai/conversations` | List conversations |
| `POST` | `/api/openai/conversations` | Create conversation |
| `GET` | `/api/openai/conversations/:id` | Get conversation with messages |
| `DELETE` | `/api/openai/conversations/:id` | Delete conversation |
| `POST` | `/api/openai/conversations/:id/messages` | Send message — **SSE streaming** |

### CalmFlow (FastAPI)

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/chat` | Pebble AI — **SSE streaming**, `###ACTIONS` protocol |
| `POST` | `/api/decompose` | Break goal → `TaskStep[]` with time/priority |
| `POST` | `/api/summarise` | Summarise document — **SSE streaming** |
| `POST` | `/api/highlights` | Extract High/Medium/Low priority content tiers |
| `POST` | `/api/suggest-task` | Mine conversation → one focused task card |
| `POST` | `/api/smart-plan` | Greedy scheduler: select tasks within time budget |
| `GET/PUT` | `/api/preferences` | Read/write inclusive UI preferences |
| `POST` | `/api/upload` | Upload PDF/DOCX for Document Intelligence parsing |

### Dashboard & System

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/dashboard/stats` | Job counts, tool usage, storage consumed |
| `GET` | `/api/healthz` | Health check (unauthenticated) |

---

## 🔐 Security Architecture

```mermaid
flowchart TD
    subgraph Client["Client (Browser / Mobile)"]
        COOKIE["🍪 noversa.sid<br/>httpOnly · sameSite=lax<br/>HMAC-signed"]
    end

    subgraph NodeAPI["Node.js API"]
        SESSION["express-session<br/>connect-pg-simple store"]
        BCRYPT["bcrypt 12 rounds<br/>Passwords + Share tokens"]
        RBAC["requireOrgRole()<br/>owner→admin→editor→viewer"]
        ZVAL["Zod validation<br/>All inputs + outputs"]
    end

    subgraph YjsWS["Yjs WebSocket Server"]
        WS_AUTH["Manual HMAC verify<br/>crypto.timingSafeEqual<br/>Document ownership check"]
    end

    subgraph FastAPIAuth["FastAPI Auth"]
        IDENTITY["_resolve_identity()<br/>1. Decode noversa.sid<br/>2. X-User-Id (UUID only)<br/>3. anon:default"]
        MAGIC["Magic Byte Check<br/>Header + binary signature<br/>file type validation"]
    end

    subgraph Safety["Content Safety"]
        CS["Azure Content Safety<br/>Cognitive pressure detection"]
        CALM["HTTP 200 calm response<br/>Never HTTP 4xx/5xx<br/>to neurodivergent users"]
    end

    COOKIE --> SESSION
    COOKIE --> WS_AUTH
    COOKIE --> IDENTITY
    SESSION --> BCRYPT
    SESSION --> RBAC
    SESSION --> ZVAL
    IDENTITY --> MAGIC
    MAGIC --> CS
    CS --> CALM

    style NodeAPI fill:#1a4731,color:#fff
    style FastAPIAuth fill:#1e3a5f,color:#fff
    style Safety fill:#8B0000,color:#fff
    style YjsWS fill:#4a1942,color:#fff
```

**Key security properties:**
- `httpOnly` cookie — immune to XSS token theft
- `timingSafeEqual` — prevents HMAC timing attacks on WebSocket upgrade
- `X-User-Id` UUID-only — prevents IDOR against integer primary keys
- Content flagged → HTTP 200 (not 4xx) — protects neurodivergent users from alarming error states
- Self-healing schema on boot — `ensureSchema()` adds missing columns/indexes idempotently, no blocking migrations

---

## 🏛️ Infrastructure

### Monorepo Structure

```mermaid
graph LR
    subgraph Root["pnpm workspace root"]
        WS["pnpm-workspace.yaml<br/>Dependency catalog<br/>Version pinning"]
        TSBASE["tsconfig.base.json<br/>Strict shared TS config"]
        TSSOL["tsconfig.json<br/>Solution file (libs only)"]
    end

    subgraph Libs["lib/ — Shared Libraries (composite + emitDeclarationOnly)"]
        SPEC["@workspace/api-spec<br/>OpenAPI 3.1 YAML<br/>+ Orval config"]
        CLIENT["@workspace/api-client-react<br/>TanStack Query hooks<br/>(auto-generated)"]
        ZOD["@workspace/api-zod<br/>Zod schemas<br/>(auto-generated)"]
        DB["@workspace/db<br/>Drizzle ORM schema<br/>+ push migrations"]
        OAI_S["@workspace/integrations-<br/>openai-ai-server"]
        OAI_R["@workspace/integrations-<br/>openai-ai-react"]
    end

    subgraph Apps["artifacts/ — Deployable Apps (tsc --noEmit only)"]
        API["@workspace/api-server<br/>Express 5 + Yjs WS"]
        CHAT["@workspace/pdf-assistant<br/>Noversa Chat"]
        LATEX["@workspace/noversa-latex<br/>LaTeX Editor"]
        CF_F["@workspace/clarity-frontend<br/>CalmFlow UI"]
        CF_B["clarity-backend<br/>FastAPI (Python)"]
        MOB["@workspace/noversa-mobile<br/>Expo Mobile"]
    end

    SPEC -->|codegen| CLIENT
    SPEC -->|codegen| ZOD
    DB --> API
    ZOD --> API
    ZOD --> CHAT
    CLIENT --> CHAT
    CLIENT --> LATEX
    CLIENT --> CF_F
    OAI_S --> API
    OAI_R --> CHAT

    style Libs fill:#1a4731,color:#fff
    style Apps fill:#1e3a5f,color:#fff
    style Root fill:#2d2d2d,color:#fff
```

### OpenAPI-First Development

```bash
# Single command regenerates all typed artifacts
pnpm --filter @workspace/api-spec run codegen
```

Produces:
- **TanStack Query hooks** — typed mutations and queries per endpoint
- **Zod schemas** — runtime validation for requests and responses
- **TypeScript interfaces** — shared between server handlers and client consumers

### Background Job System

```mermaid
stateDiagram-v2
    [*] --> queued : Job created
    queued --> processing : Scheduler dispatches
    processing --> completed : Output file written
    processing --> failed : Error + message stored
    completed --> [*] : File available 24h
    failed --> queued : Retry (max 3x)
    completed --> deleted : TTL cleanup (24h)
```

### System Dependencies

| Binary | Version | Purpose |
|---|---|---|
| `chromium` | latest | HTML → PDF rendering (full CSS/JS support) |
| `tesseract` | 5 | OCR — text extraction from scanned files and images |
| `libreoffice` | latest | Word / Excel / PowerPoint → PDF via headless subprocess |

### Logging

All server code uses **pino** (structured JSON) + **pino-http** for automatic request/response logging. Every log entry is queryable by level, route, user ID, duration, and status code. No `console.log` in production server code.

---

## 🧰 Tech Stack

### Frontend

| Technology | Version | Purpose |
|---|---|---|
| React | 18 | UI framework |
| TypeScript | 5.9 | End-to-end type safety |
| Vite | 6 | Build tool and dev server |
| Tailwind CSS | 3 | Utility-first styling |
| shadcn/ui | latest | Accessible component library (Radix UI primitives) |
| Framer Motion | 11 | Animations and transitions |
| Redux Toolkit | 2 | State management (CalmFlow) |
| TanStack Query | 5 | Server state, caching, background refetching |
| Monaco Editor | latest | VS Code editor engine (LaTeX module) |
| KaTeX | latest | Fast client-side LaTeX math rendering |
| Yjs | 13 | CRDT data structure for real-time collaboration |
| y-monaco | latest | Monaco ↔ Yjs binding |
| y-websocket | latest | WebSocket transport for Yjs |
| Wouter | latest | Lightweight client-side routing |
| Expo SDK | 52 | Cross-platform mobile (iOS + Android) |

### Backend

| Technology | Version | Purpose |
|---|---|---|
| Node.js | 24 | JavaScript runtime |
| Express | 5 | HTTP API framework |
| Python | 3.11 | CalmFlow AI backend runtime |
| FastAPI | 0.111 | Async Python web framework |
| Pydantic | 2 | Python request/response validation |
| Drizzle ORM | latest | Type-safe PostgreSQL ORM |
| PostgreSQL | 16 | Primary relational database |
| connect-pg-simple | latest | PostgreSQL session store |
| bcrypt | latest | Password hashing (12 rounds) |
| pino + pino-http | latest | Structured JSON logging |
| esbuild | latest | TypeScript → ESM bundling |
| Zod | 3 (v4 API) | Runtime schema validation |
| pnpm workspaces | 9 | Monorepo package management |

### AI & Cloud Services

| Service | Usage |
|---|---|
| OpenAI GPT-5.2 | Chat intent detection, document Q&A, LaTeX AI assistant |
| Azure OpenAI GPT-4o | Pebble AI companion, task decomposition, smart planning |
| Azure Speech Services | Multilingual TTS — Arabic, English, French, Spanish |
| Azure AI Document Intelligence | PDF/DOCX layout extraction (prebuilt-read model) |
| Azure Content Safety | Multi-tier cognitive content moderation |
| Azure Blob Storage | Long-term document archival |
| Azure App Insights | Telemetry, event tracking, performance monitoring |

---

## 🚀 Quick Start

### Prerequisites

- Node.js 24+  ·  Python 3.11+  ·  PostgreSQL 16+  ·  pnpm 9+

```bash
npm install -g pnpm
```

### 1. Clone

```bash
git clone https://github.com/YOUR_USERNAME/noversa-ai.git
cd noversa-ai
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Set up environment variables

Create a `.env` file in the root — see [Environment Variables](#-environment-variables) below.

### 4. Push database schema

```bash
pnpm --filter @workspace/db run push
```

### 5. Start all services

```bash
# Terminal 1 — Node.js API Server
pnpm --filter @workspace/api-server run dev

# Terminal 2 — Noversa Chat
pnpm --filter @workspace/pdf-assistant run dev

# Terminal 3 — Noversa LaTeX
pnpm --filter @workspace/noversa-latex run dev

# Terminal 4 — CalmFlow backend (Python)
cd artifacts/clarity-backend && pip install -r requirements.txt && python main.py

# Terminal 5 — CalmFlow frontend
pnpm --filter @workspace/clarity-frontend run dev

# Terminal 6 — Mobile (optional)
pnpm --filter @workspace/noversa-mobile run dev
```

### Regenerate API types (optional — already committed)

```bash
pnpm --filter @workspace/api-spec run codegen
pnpm run typecheck
```

---

## 🔐 Environment Variables

```env
# ── Database ────────────────────────────────────────────────────────
DATABASE_URL=postgresql://user:password@localhost:5432/noversa

# ── Session ─────────────────────────────────────────────────────────
SESSION_SECRET=your-super-secret-session-key-min-32-chars

# ── OpenAI (Noversa Chat + LaTeX AI) ────────────────────────────────
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...

# ── Azure OpenAI (CalmFlow — Pebble AI) ─────────────────────────────
AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com
AZURE_OPENAI_API_KEY=your-azure-openai-key
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4o

# ── Azure Speech Services (TTS) ──────────────────────────────────────
AZURE_SPEECH_KEY=your-speech-key
AZURE_SPEECH_REGION=eastus

# ── Azure AI Document Intelligence ───────────────────────────────────
AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT=https://your-resource.cognitiveservices.azure.com
AZURE_DOCUMENT_INTELLIGENCE_KEY=your-key

# ── Azure Content Safety ─────────────────────────────────────────────
AZURE_CONTENT_SAFETY_ENDPOINT=https://your-resource.cognitiveservices.azure.com
AZURE_CONTENT_SAFETY_KEY=your-key

# ── Azure Blob Storage ───────────────────────────────────────────────
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;...

# ── Azure App Insights ───────────────────────────────────────────────
APPLICATIONINSIGHTS_CONNECTION_STRING=InstrumentationKey=...
```

---

## 📁 Project Structure

```
noversa-ai/
├── artifacts/
│   ├── api-server/               # Express 5 API — auth, files, jobs, AI, Yjs WS
│   │   └── src/
│   │       ├── routes/           # auth · files · jobs · openai · latex · dashboard
│   │       ├── lib/
│   │       │   ├── yjs-server.ts # Yjs WebSocket + CRDT persistence
│   │       │   └── scheduler.ts  # Background job dispatcher + TTL cleanup
│   │       └── index.ts          # Bootstrap + ensureSchema() self-healing
│   ├── pdf-assistant/            # Noversa Chat — React + Vite
│   ├── noversa-latex/            # LaTeX Editor — React + Monaco + Yjs
│   ├── clarity-frontend/         # CalmFlow — React + Redux Toolkit
│   ├── clarity-backend/          # CalmFlow — Python + FastAPI
│   │   ├── main.py               # Routes + startup
│   │   ├── services/             # Azure wrappers (chat, tts, docs, safety)
│   │   ├── models.py             # Pydantic models
│   │   ├── db.py                 # PostgreSQL JSONB layer
│   │   └── monitoring.py         # Azure App Insights telemetry
│   └── noversa-mobile/           # Expo SDK 52 / React Native
├── lib/
│   ├── api-spec/                 # OpenAPI 3.1 YAML + Orval config
│   ├── api-client-react/         # Auto-generated TanStack Query hooks
│   ├── api-zod/                  # Auto-generated Zod schemas
│   ├── db/src/schema/            # Drizzle ORM table definitions
│   └── integrations-openai-*/    # OpenAI server + React helpers
├── scripts/                      # Seed scripts and utilities
├── pnpm-workspace.yaml           # Workspace config + version catalog
├── tsconfig.base.json            # Shared strict TypeScript config
├── tsconfig.json                 # Solution file (lib packages only)
└── README.md
```

---

## 🗺️ Roadmap

- [ ] **Browser Extension** — one-click document processing from any webpage
- [ ] **LaTeX WebAssembly** — full offline compilation in-browser, zero server round-trip
- [ ] **CalmFlow Calendar Integration** — smart daily planning linked to calendar events
- [ ] **Public REST API** — developer access to all document processing tools
- [ ] **50+ Format Support** — CAD files, audio transcription, spreadsheet analysis
- [ ] **Team Workspaces v2** — shared libraries with granular per-file RBAC

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

<div align="center">

Built for researchers, students, and everyone who deserves better tools.

**[⬆ Back to top](#noversa-ai-platform)**

</div>
