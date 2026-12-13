# Orbit

An AI-native personal "life OS": a single-user web app that plans your day, tracks tasks and habits,
and uses an LLM with tool-calling to act on your data — always with confirmation, explanations and an
audit trail.

**Daily Flow** is the centre of the app; every other page feeds it.

## Features

- **Daily Flow & Tasks** — today view, past-day navigation with auto-archiving, recurring task
  occurrences with due times, and rollover of unfinished work.
- **Habits** — daily tracking with skip / unskip.
- **Calendar** — scheduled work across days.
- **Learning** — courses broken into units that are auto-scheduled onto your days.
- **Systems** — repeatable checklist SOPs and templates.
- **Notes** — quick capture.
- **AI assistant** — chat with tool-calling over the app's own database (create, edit and reorganise
  tasks, categories and reminders), plus voice input transcribed with Whisper and parsed into tasks.
  Destructive actions always ask for confirmation first.
- **Push reminders** — Web Push (VAPID) from Vercel Cron, delivered to the installable PWA.
- **Safety model** — soft deletes with a Trash page, an activity log, and backup / export.
- **PIN lock** — the whole app sits behind a PIN session instead of a full auth system.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Framer Motion · Supabase (Postgres,
SQL migrations) · OpenRouter (LLM) · Groq Whisper (speech-to-text) · Web Push · Vercel + Vercel Cron

## Running locally

```bash
npm install
cp .env.example .env.local     # fill in Supabase, PIN and VAPID values
npx supabase db push           # apply the migrations in supabase/migrations
npm run dev
```

The OpenRouter and Groq API keys are entered in the app under **Settings → AI**.

`spec.md` is the full product and architecture spec the app was built from.
