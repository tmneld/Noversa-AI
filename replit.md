# AI PDF Assistant Platform

## Overview

A full-stack AI-powered PDF assistant platform where users interact with an AI chat that understands natural language requests for PDF/document processing. The AI guides users through file uploads, processes documents, and returns results in-chat — similar to iLovePDF but with a conversational AI interface.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + Framer Motion
- **API framework**: Express 5 (Node.js)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (ESM bundle)
- **AI**: Replit-managed OpenAI integration (gpt-5.2)
- **Auth**: Session-based with bcrypt

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (backend)
│   └── pdf-assistant/      # React frontend (previewPath: /)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── integrations-openai-ai-server/  # OpenAI server integration
│   └── integrations-openai-ai-react/   # OpenAI React hooks
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Features

### Core
- **AI Chat Interface** — Conversational interface where users type natural language PDF requests
- **Intent Detection** — AI maps requests to PDF tools (compress, merge, split, protect, etc.)
- **File Upload** — Drag-and-drop file upload within the chat
- **PDF Processing** — pdf-lib based processing for 10+ PDF operations
- **Job Tracking** — Async job processing with status tracking (queued/processing/completed/failed)

### Auth
- Registration, login, logout, change password
- Session-based auth with httpOnly cookies
- Protected routes requiring authentication

### Pages
- `/` — Landing page (public marketing page)
- `/login` — Login page
- `/register` — Registration page
- `/chat` — Main AI chat workspace (authenticated)
- `/history` — File/job history (authenticated)
- `/tools` — Tool library (public)
- `/profile` — Profile settings (authenticated)

## Database Tables

- `users` — User accounts (email, password_hash, name, role)
- `conversations` — AI chat conversations (userId, title)
- `messages` — Chat messages (conversationId, role, content)
- `files` — Uploaded files (userId, originalName, storedName, mimeType, sizeBytes, filePath)
- `jobs` — PDF processing jobs (userId, toolId, status, inputFileId, outputFileId, parameters)

## API Routes

- `GET /api/healthz` — Health check
- `POST /api/auth/register` — Register
- `POST /api/auth/login` — Login
- `POST /api/auth/logout` — Logout
- `GET /api/auth/me` — Get current user
- `POST /api/auth/change-password` — Change password
- `GET/POST /api/files` — List/upload files
- `GET/DELETE /api/files/:id` — Get/delete file
- `GET /api/files/:id/download` — Download file
- `GET/POST /api/jobs` — List/create jobs
- `GET /api/jobs/:id` — Get job status
- `GET/POST /api/openai/conversations` — Conversations
- `GET/DELETE /api/openai/conversations/:id` — Get/delete conversation
- `POST /api/openai/conversations/:id/messages` — Send message (SSE streaming)

## PDF Tools Supported

- `compress_pdf` — Compress PDF
- `protect_pdf` — Add password protection
- `unlock_pdf` — Remove password
- `rotate_pdf` — Rotate pages
- `merge_pdf` — Merge multiple PDFs
- `split_pdf` — Split/extract page ranges
- `extract_pages` — Extract specific pages
- `delete_pages` — Delete specific pages
- `watermark_pdf` — Add watermark text
- `number_pages` — Add page numbers

## AI Integration

Uses Replit-managed OpenAI (gpt-5.2) via environment variables:
- `AI_INTEGRATIONS_OPENAI_BASE_URL`
- `AI_INTEGRATIONS_OPENAI_API_KEY`

Azure OpenAI can be configured by setting:
- `AZURE_OPENAI_ENDPOINT`
- `AZURE_OPENAI_API_KEY`
- `AZURE_OPENAI_DEPLOYMENT_NAME`

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `SESSION_SECRET` — Session secret key
- `AI_INTEGRATIONS_OPENAI_BASE_URL` — OpenAI API base URL
- `AI_INTEGRATIONS_OPENAI_API_KEY` — OpenAI API key

## Running

- `pnpm --filter @workspace/api-server run dev` — Start API server
- `pnpm --filter @workspace/pdf-assistant run dev` — Start frontend
- `pnpm --filter @workspace/db run push` — Push DB schema
- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API types
