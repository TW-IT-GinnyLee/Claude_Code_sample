# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# First-time setup (install deps, generate Prisma client, run migrations)
npm run setup

# Development server (uses cross-env for Windows compatibility)
npm run dev

# Build
npm run build

# Run all tests
npm test

# Run a single test file
npx vitest run src/components/chat/__tests__/ChatInterface.test.tsx

# Lint
npm run lint

# Reset database
npm run db:reset
```

## Environment

Copy `.env` and set `ANTHROPIC_API_KEY`. Without a key the app runs with a `MockLanguageModel` (see `src/lib/provider.ts`) that returns static component examples — useful for development without burning API credits.

`JWT_SECRET` defaults to `"development-secret-key"` if unset.

## Architecture

### Request flow

1. User types a prompt in `ChatInterface` → submitted via `ChatContext` (`src/lib/contexts/chat-context.tsx`)
2. `ChatContext` calls `/api/chat` (POST) with `{ messages, files, projectId }` — `files` is the serialized `VirtualFileSystem`
3. `src/app/api/chat/route.ts` reconstructs the VFS, calls `streamText` with two tools:
   - `str_replace_editor` — view/create/str_replace/insert on the VFS
   - `file_manager` — higher-level file operations
4. The AI's tool calls stream back to the client; `FileSystemContext.handleToolCall` applies them to the in-memory VFS
5. On finish, if `projectId` is present and user is authenticated, messages + VFS state are persisted to SQLite via Prisma

### Virtual File System

All generated code lives in an in-memory `VirtualFileSystem` (`src/lib/file-system.ts`) — nothing is written to disk. The VFS is serialized to plain JSON for API requests and Prisma storage, then reconstructed via `deserializeFromNodes`. `FileSystemContext` wraps the VFS and exposes it to all client components.

### Live Preview

`PreviewFrame` (`src/components/preview/PreviewFrame.tsx`) renders generated components in an iframe. `createImportMap` in `src/lib/transform/jsx-transformer.ts` transforms all VFS files with Babel standalone, creates Blob URLs for each, and builds a browser `<script type="importmap">`. Third-party imports are resolved to `esm.sh`. Missing local imports get auto-generated placeholder modules. The iframe uses Tailwind CDN.

### Auth

Cookie-based JWT auth (`src/lib/auth.ts`) using `jose`. Sessions last 7 days. Anonymous users can generate components; work is tracked in `src/lib/anon-work-tracker.ts` (localStorage) and can be claimed on sign-up. Project persistence requires authentication.

### Data model

SQLite via Prisma. `Project` records store `messages` (JSON) and `data` (serialized VFS JSON). Schema is in `prisma/schema.prisma`.

### Key context providers

Two nested React contexts wrap the main UI:
- `FileSystemProvider` — owns the `VirtualFileSystem` instance and applies AI tool calls
- `ChatProvider` — owns `useChat` from Vercel AI SDK, wires file system state into API requests
