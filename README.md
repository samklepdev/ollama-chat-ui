# Ollama Chat UI

A single-user web chat UI for your own model server. It started out on Ollama and now talks to any
OpenAI-compatible server, such as [llama.cpp](https://github.com/ggml-org/llama.cpp) or LM Studio.
Pick a model, chat with it, and keep a history of past conversations across reloads.

## Features

- **Model picker** — lists the models your server offers.
- **Multiple conversations** — a sidebar to start, rename, and delete chats, each pinned to the
  model it was created with.
- **Streaming responses** — replies render token-by-token as the model generates them.
- **Markdown rendering** — headings, lists, tables, syntax-highlighted code blocks, and LaTeX
  math (`$...$` / `$$...$$`) in assistant replies.
- **Persistence** — conversations and messages are saved to a local SQLite file and survive
  reloads.
- **No auth, no cloud** — everything runs on your own machines.

## Prerequisites

- [Node.js](https://nodejs.org) 20+
- An OpenAI-compatible model server, for example llama.cpp:

  ```bash
  llama-server -m model.gguf --jinja --port 8085
  ```

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (Next.js will pick the next free port if
3000 is taken — check the terminal output). Choose a model to start your first chat.

By default the app uses `http://localhost:8085/v1`. If your server runs elsewhere, set
`LLM_BASE_URL` (e.g. in `.env.local`):

```
LLM_BASE_URL=http://localhost:8085/v1
```

## Scripts

| Command         | Description                      |
| --------------- | -------------------------------- |
| `npm run dev`   | Start the dev server (Turbopack) |
| `npm run build` | Production build                 |
| `npm run start` | Run the production build         |
| `npm run lint`  | Lint with ESLint                 |
| `npm run test`  | Run the Vitest test suite        |

## How it works

- **Frontend**: Next.js App Router + React, CSS Modules for styling.
- **Backend**: Next.js API routes (`src/app/api/**`) proxy every call to the model server, so the
  browser never talks to it directly. The chat endpoint streams the reply to the client and
  persists it once it finishes.
- **Persistence**: SQLite via `better-sqlite3` (`local.db`, created automatically on first run),
  with a `conversations` and `messages` table — no ORM.
- **Markdown**: `react-markdown` with `remark-gfm`, `rehype-highlight` (code highlighting), and
  `remark-math` / `rehype-katex` (LaTeX).

`local.db` is gitignored — your chat history stays local and isn't checked into version control.

## Project docs

Design spec and implementation plan for how this was built live under
`docs/superpowers/specs/` and `docs/superpowers/plans/`.
