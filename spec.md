# Orbit — Full Product & Architecture Spec

*This document is fully self-contained. It merges every concrete detail from the brainstorm transcript (`plan.md`) with the architecture decisions from the grilling session, and explicitly resolves every gap/contradiction found in the source material. A fresh implementation session should be able to start building directly from this file with no further clarification needed. `plan.md` is kept only as historical record of raw intent — do not re-derive decisions from it; this file supersedes it.*

---

## 1. Vision

> An AI-native life operating system that learns how you work, helps you execute your day, and continuously improves your workflow through personalized coaching.

Single-user, personal system (Rishant only — no multi-tenant concerns, no signup flow). **Daily Flow is the center of the product** — every other page/feature exists to feed or improve it. Orbit doesn't ask "where should this information go?" (like Notion/Todoist) — it asks "how do I get this done?"

### Orbit Philosophy (ships verbatim as static content on Settings → Orbit Philosophy)

- AI assists. Humans decide.
- Every recommendation must be explainable.
- Your memories belong to you.
- Progress matters more than completion.
- Reality is more important than planning.
- Every decision should reduce decision fatigue.
- Daily Flow is the center of Orbit.
- Every piece of data has one source of truth.
- AI learns continuously.
- AI memories are transparent — you can inspect, edit, delete, forget everything.
- Orbit grows with you. It doesn't force you to fit its workflow — it adapts to yours.
- Orbit is forgiving — nothing important disappears immediately, everything can be restored, everything leaves an audit trail.
- AI acts with permission. AI explains its reasoning. AI can always be corrected.

### Four layers of safety (apply everywhere, not just to AI actions)

1. **Confirmation** before structural or destructive changes (AI *or* manual).
2. **Explainability** for every AI recommendation and significant action.
3. **Activity Log** showing who changed what and when.
4. **Trash** so nothing important is lost by mistake.

---

## 2. Tech Stack

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + **shadcn/ui for every component** (only hand-roll a component if no shadcn equivalent exists) + Framer Motion for transitions/animations
- **Backend/DB:** Supabase (Postgres). **No Supabase Auth** — single-user PIN gate instead (see §7). No `user_id` columns anywhere; there is only ever one user.
- **Hosting:** Vercel (app + Vercel Cron for all scheduled jobs)
- **AI (chat/tool-calling):** OpenRouter. Model ID is a config value (`settings.openrouter_model_id`), not hardcoded — **left unset intentionally, set it via Settings → AI when available; do not block implementation on this.**
- **Voice transcription:** Groq Whisper API (OpenAI-compatible endpoint)
- **Push notifications:** Web Push (VAPID keys) via installable PWA. **Requires the user to add Orbit to iPhone Home Screen** for push to work at all (iOS Safari constraint) — surface this as an onboarding prompt.
- **Search:** Postgres full-text search (`tsvector`/`tsquery`), no external search service.
- **Offline:** Service worker with local cache (IndexedDB) + sync queue + conflict resolution (see §12).
- **Testing:** Comprehensive — unit/integration tests for data logic (occurrence generation, rollover, soft-delete queries), API routes, AI tool-call handlers (especially destructive ones), and key UI flows. Use Vitest + React Testing Library + Playwright (or equivalent) for e2e on critical paths (PIN unlock, create/complete task, AI destructive-action confirmation).
- **Design guidance:** apply the `vercel-react-best-practices` and `web-design-guidelines` skills throughout; use the `agent-browser` skill (Brave, not Chrome) for any manual browser verification.

---

## 3. Information Architecture (final, resolved)

**Sidebar (all devices, collapses to icons/drawer on mobile):**

1. Daily Flow *(home / default route)*
2. Tasks
3. Habits
4. AI
5. Briefing
6. Trash
7. Settings

**Global command palette — `Cmd/Ctrl+K`** (resolves a contradiction in `plan.md`, which used Ctrl+K for both "Search Everywhere" and "Quick Capture" as if separate): **one unified palette.**
- Opens with a text input and live-updating results below as you type (Search Everywhere behavior — searches tasks, habits, notes/context, projects, courses, archives, goals, AI memories, briefings, reviews; filter chips: All / Tasks / Habits / Notes / Projects / Courses / Goals / Reviews / AI Memory / Archives).
- If there are no matching results, or you press Enter/click "Capture" without selecting a result, the typed text is sent to the Quick Capture parser (AI tool-calling, safe-action tier — see §11) and created immediately (task/reminder/note), with a toast + Undo.
- A floating `+` button (bottom-right, mobile-first) opens the same palette pre-focused on capture mode, for thumb reach.

**Goals and Relationships have no dedicated sidebar page.** Goals are managed via AI chat/Settings→Memory and surfaced as an AI reasoning layer (§13). Relationships are a queryable graph surfaced contextually — as a "Related" section on task/project detail views, and answerable via AI chat ("what's connected to this?") — not a standalone page in v1.

**Dashboard, Activity Log, Memory, Integrations, Notifications, Security, Backup & Export, Orbit Philosophy, Category customization** all live as **Settings subsections** (resolves `plan.md`'s inconsistent placement of "Dashboard" — first described as living in Settings, later mocked up as a full command-center; the Settings-subsection placement is the one to build). Dashboard's "Recent Activity" card shows the latest ~10 entries with a "View All" link into the full Activity Log subsection (resolves overlap between `plan.md`'s "Dashboard" recent-activity card, its separate "Activity Log," and its separate in-app "Notification Center" — these three are merged into one Activity Log, filterable by type).

---

## 4. Build Phases (dependency order — nothing from `plan.md` is cut, this governs sequencing only)

1. **Foundation** — Supabase schema (all tables below), PIN auth + rate-limit/lockout, soft-delete convention (`deleted_at` everywhere) + `trash_index` table, `events` activity-log convention, base Next.js/shadcn app shell with sidebar nav.
2. **Core loop** — Daily Flow (time blocks, collapse/rollover behavior, complete/skip), Tasks (3-level category picker, Add Task modal, column + Kanban views, Archive), Habits (management page + per-day recurrence), Settings basics (categories/colors/ordering, time-block hours, PIN management).
3. **Integrations** — Settings → Integrations page with on-demand health-check cards for Supabase/OpenRouter/Groq, System Health summary, Developer Mode toggle. (Needed before wiring real AI/voice calls so keys can be verified.)
4. **AI chat + voice** — AI page (Chat tab), tool-calling action framework with safe/structural/destructive tiers + Execution Plan preview, Quick Capture via command palette, voice input via Groq Whisper, AI-driven category management (create/rename/move/merge/delete via chat or voice).
5. **Memory / Briefing / Goals** — nightly Vercel Cron analysis job populating `memories`, Briefing page (cron-generated, cached), End-of-Day Review flow, Weekly Review (Sunday cron), Goals as AI-layer with explicit `goal_links`.
6. **Trash / Activity Log / Search polish** — Trash UI over `trash_index`, full Activity Log subsection, command palette search polish, Quick Capture edge cases.
7. **Adaptive AI / Explainability / Relationships / Notifications** — behavioral pattern detection feeding Memory, AI Explainability ("Why?" using stored reasoning), Relationships graph + contextual UI, reminder scheduling infrastructure (Vercel Cron + Web Push), Notification Center consolidation, offline sync.

---

## 5. Data Model

Single-user: **no `user_id` column on any table.** Every table listed here gets `deleted_at timestamptz null` (soft-delete) unless noted. Every mutating operation additionally writes a row to `events` (§5, activity log).

### 5.1 Category hierarchy (fixed 3 levels)

```
categories            (id, name, color, sort_order, icon?, created_at, deleted_at)
subcategories         (id, category_id fk, name, color?, sort_order, created_at, deleted_at)
sub_subcategories     (id, subcategory_id fk, name, color?, sort_order, created_at, deleted_at)
```
- `color` on subcategory/sub-subcategory is nullable — inherits nearest ancestor's color unless overridden.
- `sort_order` is per-parent and drag-reorderable in Settings, separately configurable **per time block** on Daily Flow (i.e. a `category_time_block_order` join table: `category_id, time_block, sort_order`).
- "Learning" is created as a normal top-level category — no special-cased category type. Course-tracking fields live on `tasks`, not on the category (see below).

### 5.2 Tasks

```
tasks (
  id, name,
  category_id, subcategory_id null, sub_subcategory_id null,
  priority enum(low, medium, high) default medium,
  context text null,            -- markdown; labeled "Context" in UI, not "Notes"
  archived boolean default false, archived_at null,
  -- course-tracking fields (nullable; used when task represents a course, typically under Learning)
  course_total_units int null,
  course_unit_type enum(video, page, chapter, section, custom) null,
  course_total_hours numeric null,
  course_target_date date null,
  course_current_progress numeric null,   -- e.g. 11.5 = halfway through unit 12
  course_source_url text null,
  created_by enum(user, ai) default user,
  created_at, updated_at, deleted_at
)

attachments (id, task_id fk, type enum(file, image, link), url, created_at, deleted_at)

task_occurrences (
  id, task_id fk,
  date, time_block enum(morning, afternoon, evening, night),
  completed_at null,
  reminder_offsets int[] null,   -- minutes before start, e.g. {60,10}; empty/null = no reminder
  created_at, deleted_at
)
```
- **No `rolled_over_from` column and no "skip" state.** Rollover is computed at read time (§8): an occurrence whose `time_block` has fully elapsed today and `completed_at IS NULL` is *displayed* in the current block (and still shown, badge-marked, in its original block) — no new row is written. Night occurrences that finish incomplete do not roll into tomorrow; they're simply "missed" for stats purposes.
- Tasks have **no skip/cancel action** — only complete or (implicitly, via non-completion) roll-forward/missed.
- "Add to Today" button (Tasks page, every task row) opens a block-picker (Morning/Afternoon/Evening/Night) and creates a `task_occurrences` row for today in the chosen block. If an occurrence already exists for today, offer to move it instead of duplicating.
- Archiving a task (`archived = true`) does **not** delete it or its occurrences — it just hides it from default Tasks views. AI suggesting an archived task for today creates a new occurrence without touching `archived`/`archived_at` (source of truth stays archived).

### 5.3 Habits

```
habits (
  id, name, time_block enum(morning, afternoon, evening, night),
  days_of_week int[] default '{0,1,2,3,4,5,6}',  -- 0=Sunday ... 6=Saturday; per-day recurrence from day one
  color null, context text null,
  created_at, deleted_at
)

habit_occurrences (
  id, habit_id fk, date,
  completed_at null,
  skipped_at null, skip_reason text null,   -- habits DO have the left-check/right-cross skip pattern
  reminder_offsets int[] null,
  created_at, deleted_at
)
```
- Occurrences are only generated for dates matching `days_of_week`.
- Streaks are computed from `habit_occurrences.completed_at` continuity, not stored as a separate counter (avoids drift).

### 5.4 Goals & Relationships

```
goals (id, name, description null, target_date null, status enum(active, achieved, archived) default active, created_at, deleted_at)

goal_links (id, goal_id fk, entity_type enum(category, subcategory, sub_subcategory, task), entity_id, created_at, deleted_at)
-- Created explicitly when a goal is defined via AI chat (AI asks "which categories/projects contribute to this goal?").

relationships (id, from_type text, from_id uuid, to_type text, to_id uuid, label text null, created_at, deleted_at)
-- General entity-to-entity graph (task<->project, project<->client, book<->course, etc).
-- Deliberately a SEPARATE table from goal_links, not shared — different lifecycle and query patterns.
```

### 5.5 Activity log (single source for Dashboard "Recent Activity", Activity Log page, and Notification Center)

```
events (
  id, actor enum(user, ai), action text,          -- e.g. "task.created", "category.deleted", "ai.suggestion_accepted"
  entity_type text, entity_id uuid,
  summary text,                                    -- human-readable, e.g. "Created task: College → Physics → Assignment 4"
  metadata jsonb null,
  created_at
)
```
Written by **every** mutation starting in Phase 1 (not deferred to Phase 6 when the Activity Log UI is built) — see decision table §16.

### 5.6 Trash

```
trash_index (
  id, entity_type text, entity_id uuid,
  name_snapshot text,                              -- so Trash can render without joining the (soft-deleted) original row
  original_location jsonb,                          -- e.g. {"category":"Projects","subcategory":"Instagram"}
  deleted_by enum(user, ai), reason text null,
  deleted_at,
  purge_at null                                      -- computed from settings.trash_auto_cleanup_days at delete time
)
```
- Every soft-delete (setting `deleted_at` on any entity table) writes a matching `trash_index` row in the same transaction/mutation. Restoring clears `deleted_at` on the original row **and** removes the `trash_index` row. This avoids UNION-querying ten different tables to render Trash.
- Auto-cleanup: a daily Vercel Cron job hard-deletes rows where `purge_at < now()`. Default retention: 90 days (configurable: 30/60/90/Never in Settings → Security or Trash).

### 5.7 Memory

```
memories (
  id,
  category enum(personal_profile, preference, active_context, behavioral, ai_observation),
  content text,
  confidence_score int null,        -- 0-100; null for explicit personal_profile/preference entries (not inferred)
  source_summary text null,          -- e.g. "23 accepted suggestions, 18 completed sessions"
  learned_from_days int null,
  first_learned_at, last_confirmed_at,
  pinned boolean default false,      -- always weighted highly, never auto-pruned
  locked boolean default false,      -- AI cannot update/overwrite this entry
  created_at, deleted_at
)
```
Populated by a **nightly Vercel Cron job** (Phase 5) that analyzes recent `task_occurrences`/`habit_occurrences`/`events` and asks the LLM to propose new/updated `behavioral`/`ai_observation` entries. `personal_profile`/`preference`/`active_context` entries are written directly (by user input or AI chat with confirmation), not by the nightly job.

### 5.8 AI suggestions & explainability

```
ai_suggestions (
  id, type enum(archived_task, schedule_change, insight, coaching, other),
  title, description,
  reasoning jsonb,     -- { "reasons": ["94% completion in afternoons", "51% at night", ...], "confidence": 96, "data_range": "Last 42 days" }
  status enum(pending, accepted, dismissed, later) default pending,
  related_entity_type null, related_entity_id null,
  created_at, deleted_at
)
```
`reasoning` is written **at generation time** (by whatever process created the suggestion — nightly job or chat) so the "Why?" UI is an instant read, never a fresh LLM call.

### 5.9 Briefings & reviews (one table, discriminated by type)

```
reports (
  id, type enum(daily_briefing, eod_review, weekly_review),
  period_date date,                 -- the day (briefing/EOD) or week-start (weekly)
  content jsonb,                     -- structured sections, see §14 for exact shape per type
  eod_responses jsonb null,          -- answers to EOD review questions, only for type=eod_review
  created_at
)
```
Daily Briefing and Weekly Review are **pre-generated by Vercel Cron** and cached here (instant page load). EOD Review is user-initiated (button or evening prompt) and writes its row once you answer the questions.

### 5.10 Notifications

```
notification_subscriptions (id, endpoint text, p256dh text, auth text, created_at)
-- Web Push subscription per device/browser.
```
Reminder config lives on `task_occurrences.reminder_offsets` / `habit_occurrences.reminder_offsets` (§5.2/5.3) — no separate reminders table needed. A Vercel Cron job runs every minute, finds occurrences whose reminder time has arrived and hasn't fired, sends a templated Web Push (§15), and marks it sent (add `reminder_sent_at timestamptz[]` alongside `reminder_offsets`, or a lightweight `sent_reminders` join table — implementer's call, functionally equivalent).

### 5.11 Settings (single row — this is a single-user app)

```
settings (
  id (singleton),
  pin_hash, pin_enabled boolean default true,
  failed_pin_attempts int default 0, pin_locked_until timestamptz null,
  auto_lock_timeout_minutes int null,   -- null = lock immediately on close/background
  time_block_hours jsonb default '{"morning":[5,12],"afternoon":[12,17],"evening":[17,21],"night":[21,5]}',
  default_reminder_offset int default 10,
  briefing_style enum(compact, standard, detailed, executive) default standard,
  quiet_hours jsonb default '{"start":"22:30","end":"06:30"}',
  notification_priority_default enum(normal, silent, high) default normal,
  developer_mode boolean default false,
  trash_auto_cleanup_days int default 90,   -- or null for "Never"
  openrouter_model_id text null,             -- set later, not an implementation blocker
  openrouter_api_key text null,
  groq_api_key text null,
  updated_at
)
```

---

## 6. Daily Flow (home page)

**Layout:** vertically flows Morning Habits → Morning Tasks → Afternoon Habits → Afternoon Tasks → Evening Habits → Evening Tasks → Night Habits → Night Tasks. Each of the 8 sections is an independently collapsible toggle list.

**Top bar controls:**
- "Hide All Habits" / "Hide All Tasks" toggle buttons.
- "Hide Completed" toggle (hides completed habits/tasks/learning items across all blocks).
- "Hide Rolled Over Tasks" toggle (hides tasks appearing in the *current* block purely because they rolled over from an earlier block today — they remain visible, badge-marked, in their **original** block's collapsed view regardless of this toggle).
- Focus Mode toggle: when on, hides every block except the current time block, hides tomorrow, hides other projects/categories not in the current block, hides AI Suggestions. Shows only what's actionable right now.
- Mic button, bottom-right floating: voice capture (Groq Whisper → transcript → same tool-calling pipeline as chat/Quick Capture). **Additive only** — never replaces manual entry; every voice action still goes through the same safe/structural/destructive confirmation tiers as chat (§13).

**AI Daily Brief** (top of page, above the flow): one paragraph, 80–150 words, generated by the cron-cached `reports` row for today (`type=daily_briefing`, rendered compactly here — the full multi-section version lives on the Briefing page, §14). Mentions: today's habit/task completion %, weekly completion %, current streaks, frequently-skipped habits, multiply-rolled-over tasks, upcoming deadlines, learning progress, today's estimated workload, one short recommendation.

**AI Suggestions** (directly below the brief): 1–3 ranked suggestions surfaced from `ai_suggestions` (type=archived_task primarily), ranked by time-since-archived, due date, priority, postponement count, today's remaining free time, and current project focus. Each shows title/description + **Add to Today / Dismiss / Later** buttons. "Add to Today" opens the same block-picker as the Tasks-page "Add to Today" button, creates an occurrence, and **does not un-archive or move the source task**. Dismissing repeatedly should reduce that suggestion's future ranking (tracked via `ai_suggestions.status` history + feeding the nightly Memory job).

**Per-section behavior (each of the 8 collapsible lists):**
- Complete button (✓) on the **left** of every row. Habits additionally get a skip button (✕) on the **right** — skipping removes the habit from the active view and records `habit_occurrences.skipped_at` (+ optional reason) rather than leaving it dangling incomplete. Tasks have **no** right-side skip button (§5.2) — leaving a task unchecked lets it roll forward naturally.
- Rows are grouped by category, ordered per the user's configured `category_time_block_order` for that block, then sorted by priority within each category group.
- Category color is shown as a left border/dot on each row (auto-assigned by default, overridable in Settings).
- **Auto-collapse:** as the clock crosses into a new time block, the previous block's habit/task sections auto-collapse (can still be manually re-expanded). A collapsed section header shows:
  - a **count badge with red background** if it has incomplete items remaining (separate counts for habits vs. tasks in that block), or
  - a **green border / "Completed" label** if everything in it was finished.
- Rolled-over tasks display with a small "rolled over from Morning" badge in whichever block they're currently shown in (unless "Hide Rolled Over Tasks" is on).

---

## 7. Authentication & Security

- **No Supabase Auth, no signup/login flow, no `user_id` anywhere.** The entire app is gated by a single PIN.
- PIN is 4–8 digits, **hashed** (bcrypt/argon2) in `settings.pin_hash`, never stored plaintext.
- **Rate limiting + lockout:** after 5 consecutive failed PIN attempts, lock further attempts for 15 minutes with exponential backoff on repeated lockouts (e.g. 15min → 30min → 60min). Track via `settings.failed_pin_attempts` / `settings.pin_locked_until`.
- Auto-lock behavior configurable in Settings → Security: lock immediately when the app backgrounds/closes (default), or after N minutes of inactivity (5/15/30).
- Settings → Security also has: Change PIN, Enable/Disable PIN lock, Trash auto-cleanup retention.
- This is an internet-facing Vercel deployment (required for push notifications and any-device access) protected by nothing but this PIN + rate limiting — do not weaken the lockout behavior for convenience.

---

## 8. Tasks page

- **Views:** Column view (default) and Kanban view, toggled with a switch at the top.
- **Column view:** 3-level category picker drives what's shown.
  - **Desktop:** Row 1 = top-level category buttons. Selecting one reveals Row 2 = its subcategories. Selecting one reveals Row 3 = its sub-subcategories. Only one selection active per row at a time (drilling down, not multi-select). Rows wrap to additional lines based on available width/label length.
  - **Mobile:** same drill-down expressed as 3 cascading `<Select>` dropdowns (Category → Subcategory → Sub-subcategory) instead of button rows.
  - Selected path's tasks render as a list, sorted by priority then due date, with each row showing its "Add to Today" button, priority badge, category color, and reminder icon if one is set.
- **Kanban view:** columns = **top-level categories** (Personal, College, Freelancing, Learning, ...), i.e. every category's tasks visible side-by-side as swim lanes simultaneously — a complementary "see everything at once" view to the drill-down column view, not a status board. Drag-and-drop between columns re-categorizes a task (with the standard structural-change confirmation, §13, since changing a task's category is a structural edit when done via AI, but a direct manual drag in the UI does not require AI confirmation — manual UI edits are user-initiated and don't go through the AI safety tiers at all, those tiers only gate *AI-initiated* actions).
- **Archive:** every category/subcategory/sub-subcategory implicitly has an archive — archived tasks (`tasks.archived = true`) are simply excluded from default queries. A dedicated "Show Archived" toggle or `/tasks/archive` view lists them, filterable by the same 3-level picker.
- **Add Task modal** (shadcn Dialog), exact fields in this order:
  1. **Task Name** (text input)
  2. **Schedule** — date picker + time, or a Morning/Afternoon/Evening/Night block selector. Every task must be scheduled — there is no "no schedule" state; if the user doesn't pick a date, default to "add to Archive, schedule later via Add to Today."
  3. **Category** — the 3-level picker (§ above)
  4. **Priority** — Low / Medium / High
  5. **Context** — multiline, **markdown-enabled** text box, labeled "Context" (not "Notes") — holds instructions, requirements, links, anything relevant. Includes a **✨ Improve** button beside it: sends the current draft text to the AI (safe-tier action, no confirmation needed since it only rewrites this field, doesn't mutate stored data until Save) to clean up messy notes into structured markdown, or to extract objectives/deadline/requirements/links/subtasks from pasted content (e.g. a pasted email or assignment brief).
  6. **Attachments** (optional) — file upload, image upload, or paste-a-link, stored in `attachments`.
  7. Save / Cancel.
- **Reminder field** lives here too (see §15): dropdown with None / At scheduled time / 5 / 10 / 15 / 30 min before / 1 hour before / Custom, multi-select capable (checkboxes) for tasks needing more than one reminder. Defaults to `settings.default_reminder_offset`.

---

## 9. Habits page

- Standalone management page (create/edit/archive habits) in addition to their appearance inside Daily Flow.
- Fields: Name, Time Block (Morning/Afternoon/Evening/Night), Days of Week (multi-select, defaults to every day), Color, Context notes, Reminder config (same offsets pattern as tasks, e.g. "7:00 AM every day" for a Morning Workout habit).
- Streaks shown per habit (computed from occurrence completion continuity, not stored).

---

## 10. Settings — full subsection list

1. **General** — misc app preferences.
2. **Appearance** — theme, density, etc.
3. **Categories** — manage the 3-level hierarchy, color overrides, per-time-block drag ordering.
4. **Security** — PIN management, lockout status, auto-lock timeout, Trash retention period.
5. **AI** — OpenRouter model selection (config value, see §2), briefing style (Compact/Standard/Detailed/Executive), default reminder offset.
6. **Integrations** — see §10a below.
7. **Notifications** — Notification priority levels (Normal/Silent/High), Quiet Hours window, default reminder offset (mirrors AI section — single source of truth, don't duplicate the field, just surface it in both UIs if convenient).
8. **Memory** — see §13.4.
9. **Dashboard** — command-center overview: Current Focus, Today's Completion %, Weekly Progress %, Current Goal, AI Confidence, Current Streak (top cards); Recent Activity (last ~10 `events`, links to full Activity Log), Upcoming Deadlines, AI Suggestions, Learning Progress (middle); Projects/Habits/Learning/Health summary (bottom).
10. **Activity Log** — full searchable/filterable feed over `events` (this subsection *is* the "Notification Center" and "Activity Log" from `plan.md`, merged — see §3).
11. **Backup & Export** — **deferred entirely for v1** (Supabase point-in-time recovery covers disaster recovery in the meantime). Ship a disabled "Coming soon" stub, don't build export logic yet.
12. **Orbit Philosophy** — static page rendering the content in §1.

### 10a. Integrations subsection detail

- **System Health card** at top: overall status + per-service connected/not (Database, Auth n/a since no auth, Storage, AI/OpenRouter, Voice/Groq, Notifications).
- One card per integration (OpenRouter, Supabase, Groq Whisper): shows status (🟢/🔴/🟡), last-test time, latency. **"Test Connection" button, checked on-demand only — no background polling** (avoids an extra cron job and unnecessary calls to services you're not actively using).
- **Developer Mode** toggle: when on, surfaces API response times, AI prompt logs (optional sub-toggle), DB query time, tokens used, current model, cost estimation, cache hits, errors/warnings throughout the app.
- **AI Usage** mini-dashboard: messages today, voice commands today, suggestions accepted/rejected, estimated cost, average response time.
- **Storage** breakdown: DB size, voice recordings, documents, course data, cached AI responses.
- **Error Log**: recent failures (e.g. "Discord API Timeout", "OpenRouter returned invalid JSON") with a "View Details" expand. *(Discord integration itself is out of scope for v1 — this card format is generic/reusable for whatever integrations exist at the time.)*

---

## 11. AI page

**Tabs/sections:** Chat · Insights · Suggestions · Weekly Review (links to the Briefing-page weekly review) · Ask AI (natural-language query over your whole system, powered by the same Postgres full-text search + tool-calling).

- Chat has full read/write access to your system within the safe/structural/destructive tiers (§13). Example capabilities directly from the transcript: "What do I still have left today?", "Reschedule everything after 6 PM", "Move my chemistry revision to tomorrow", "What habits have I been missing this week?", "Plan my next three days because I have exams", "How many hours of my React course are left?", "Create tasks from this syllabus."
- **Rule: AI never just states a problem — it always proposes a solution/action alongside it.** ("You've missed your workout 4 times because it's scheduled at night. Move it to the morning based on your completion history?" — not just "You've missed your workout 4 times.")
- Insights/Suggestions tabs surface `ai_suggestions` rows of type `coaching`/`insight` (not just `archived_task`), e.g.: "You've been rolling over evening tasks for 5 days. Move them to the afternoon?" / "Your morning block averages 95% completion, night is 40% — move some night tasks earlier?" / "5 of your 12 active projects haven't been touched in a month — archive them?" / "Learning sessions consistently finish in ~35 minutes — schedule 35-minute blocks instead of 1 hour?" / "60% of your time this week went to freelancing, 15% to college — intentional?" / "This course is falling behind target — redistribute remaining lessons?"

---

## 12. Offline support

Full offline support with sync, per decision:
- Service worker caches the app shell + last-fetched data (Daily Flow, Tasks, Habits) in IndexedDB.
- Mutations made while offline (complete task, create task, etc.) queue locally and replay against Supabase when connectivity returns.
- Conflict resolution: last-write-wins is acceptable for a single-user app **except** for completion state — if a task/habit occurrence was completed both locally-offline and remotely (e.g. from another device) before sync, prefer "completed" over "incomplete" (don't let a stale offline queue un-complete something). Structural changes (category edits) queued offline should surface a conflict banner if the same entity was structurally changed remotely in the meantime, rather than silently overwriting.
- AI chat/voice features require connectivity (no offline LLM) — show a clear "AI unavailable offline" state rather than queueing chat messages.

---

## 13. AI Action Architecture

**Pattern:** LLM tool-calling (OpenRouter's tool-use API) against a fixed, explicitly defined set of backend functions. Every function is tagged with a tier:

| Tier | Behavior | Examples |
|---|---|---|
| **Safe** | Executes immediately, no confirmation | create_task, complete_task, add_reminder, create_note, start_timer, add_course, update_learning_progress |
| **Structural** | Preview shown, requires Confirm/Edit/Cancel | create_category, create_subcategory, create_sub_subcategory, rename_category, move_task_between_categories (when AI-initiated), merge_categories |
| **Destructive** | Impact summary (counts of affected tasks/notes) + "Archive instead" offered alongside Confirm/Cancel | delete_category, delete_subcategory, delete_sub_subcategory, bulk_delete |

- **Multi-step commands get an Execution Plan preview** before anything runs: e.g. "Tomorrow morning add React, move Physics to evening, archive the old Canva project" → shown as a numbered plan (1. Schedule React Course for Tomorrow→Morning, 2. Move Physics Assignment to Tomorrow→Evening, 3. Archive Canva Project) with Execute / Modify / Cancel.
- **Ambiguous placement:** if AI can't determine which category a new item belongs to, it asks rather than guessing (e.g. "Should I add Nike under Projects→Instagram, Projects→Web Development, or Projects→Design?").
- **Category management via chat/voice** is a first-class capability, not just task management — create/rename/move/merge/delete at any of the 3 levels, all going through the tiers above. Example voice command spanning multiple structural creates: "Create a new project called Orbit Website. Inside it, create Frontend, Backend, and Database. Under Frontend, add Landing Page and Dashboard." → shown as one Execution Plan, confirmed once.
- **Manual UI actions (drag-and-drop, direct edits in the Tasks/Habits UI) do not go through these tiers** — the tiers exist to gate *AI-initiated* changes specifically, since a human directly clicking "delete" in the UI is already an explicit, deliberate action (though it still goes through the same soft-delete + Trash safety net as everything else).

### 13.1 Memory generation (§5.7)
Nightly Vercel Cron job: pulls the last N days of `task_occurrences`/`habit_occurrences`/`events`, sends a summary to the LLM, gets back proposed `behavioral`/`ai_observation` memory entries with confidence scores, writes/updates `memories` rows. `personal_profile`/`preference`/`active_context` entries are set explicitly (direct user input, or AI chat with the user confirming) — the nightly job never touches those categories.

### 13.2 Goals (§5.4)
AI-only layer, not part of the visible category hierarchy — Tasks page's 3-level picker never shows a Goals level. When a goal is created (via AI chat), the AI asks which categories/subcategories/tasks contribute to it and writes explicit `goal_links` rows. Progress-toward-goal questions ("How am I progressing toward becoming a React Developer?") are answered by aggregating occurrence data across the linked entities.

### 13.3 Explainability
Every `ai_suggestions` row has its `reasoning` (bullet list of factors + confidence % + data range used, e.g. "Last 42 Days") written **at generation time**. The "Why?" button in the UI just renders this stored JSON — never triggers a fresh LLM call.

### 13.4 Memory Settings page detail
Sections, matching `plan.md` exactly: **Personal Profile** (name, college, semester, goals, preferred hours — explicit), **Behavioral Memory** (auto-learned patterns, each showing "Learned from: N days of data"), **Active Context** (current high-priority focuses, e.g. "Preparing for Semester Exams — Ends Aug 12"), **Preferences** (explicit settings like default study block), **AI Memories** (individual observations with confidence + source), **Knowledge Sources** (why the AI believes something, e.g. "23 accepted suggestions, 18 completed sessions → 97% confidence"), **Memory Manager** controls per entry (Pin / Edit / Delete / Forget / Lock from AI updates), and a **Memory Evolution** summary at the top (counts by category + "Recently Learned" feed of the last few days' new/updated memories).

---

## 14. Briefing, End-of-Day Review, Weekly Review

All three are `reports` rows (§5.9), rendered with a mix of paragraphs, numbered lists, and section headers (not a wall of text).

### 14.1 Daily Briefing (`type=daily_briefing`)
Pre-generated each morning by Vercel Cron, cached. Sections, in order:
1. **Good Morning header + paragraph** — yesterday's completion stats, notable pattern, one forward-looking note.
2. **Today's Top Priorities** — numbered list (3–5 items) + estimated total focused-work time.
3. **Things You Shouldn't Forget** — bullet list of loose ends (deadlines, follow-ups).
4. **AI Suggestions** — numbered, each with its reasoning inline and an **Action** button (wires to the same accept/dismiss/later flow as Daily Flow's AI Suggestions).
5. **Learning Progress** — per active course: units done/total, hours done/total, target date vs. current prediction, ahead/behind status + a concrete catch-up recommendation if behind.
6. **Weekly Performance** — tasks/habits/learning/freelancing stats for the current week so far.
7. **AI Observations** — 2–4 bulleted patterns noticed recently (backed by `memories` entries).
8. **Forecast** — per-project/course completion date predictions (✅ on track, ⚠ at risk).
9. **One Recommendation for Today** — single closing focus suggestion.

Style is configurable (`settings.briefing_style`): Compact (priorities + one-line summary only), Standard (all sections above), Detailed (Standard + more Observations/Forecast depth), Executive (priorities + actions only, no narrative).

AI should reference **whether its own past suggestions worked** when it has that data (e.g. "Yesterday I suggested moving React to the afternoon. You did, and finished 32 minutes faster than average — I'll keep recommending afternoon sessions.").

### 14.2 End-of-Day Review (`type=eod_review`)
User-initiated (an "End Day" button, or an evening prompt/notification). Flow:
1. Summary stats shown first (tasks X/Y, habits X/Y, learning minutes, overall %).
2. Questions — **only asks what it can't already detect from data**:
   - Productivity rating (1–5 stars)
   - What slowed you down? (checkboxes: Procrastination / Distractions / Low Energy / Too Much Work / Bad Planning / Other)
   - Biggest achievement today? (free text)
   - Anything Orbit should remember? (free text → becomes a `memories` entry, category `active_context` or `behavioral` depending on content)
   - Was today's schedule realistic? (Yes / No / Too Easy / Too Hard)
   - **Learning-specific, only if a course occurrence was scheduled today:** which unit did you actually reach? (this is the mechanism for partial-progress tracking — AI cannot detect "watched half of Video 11" automatically, so it asks). Updates `tasks.course_current_progress`; if the planned unit wasn't fully reached, the day's learning occurrence stays incomplete and remaining units get replanned across upcoming sessions rather than blindly continuing the original schedule.
3. Answers stored in `eod_responses`; feeds that night's Memory-generation cron job.

### 14.3 Weekly Review (`type=weekly_review`)
Auto-generated every Sunday by Vercel Cron, cached. Sections: Week Summary (tasks/habits/learning/freelancing % + hours), Biggest Win, Biggest Bottleneck, AI Learned (newly confirmed behavioral patterns + confidence %), Next Week Focus (2–3 suggested priorities), Weekly Reflection (AI-generated closing paragraph).

---

## 15. Notifications (push)

- **No AI-generated summary pushes, ever.** Push notifications are for time-sensitive reminders only; the Briefing page is where AI narrative content lives. This resolves a direct contradiction in `plan.md` (an early message proposed AI daily-summary pushes; a later message explicitly retracted that in favor of reminder-only pushes — the later, explicit instruction wins).
- **Per-occurrence reminder config** (`reminder_offsets`, §5.2/5.3): None / At scheduled time / 5 / 10 / 15 / 30 min before / 1 hour before / Custom, multi-select (a task can have both a 1-hour and a 10-minute reminder). Default comes from `settings.default_reminder_offset` (10 min) unless overridden per task/habit.
- **Delivery:** Vercel Cron job runs every minute, queries occurrences with an unfired reminder whose time has arrived, sends Web Push via VAPID to all rows in `notification_subscriptions`.
- **Content is template-filled from stored fields, never an LLM call at send time** (keeps the per-minute cron fast and avoids AI cost/latency risk on time-sensitive delivery). Templates, natural-sounding but deterministic:
  - Task: `"{task_name} starts in {offset_label}. It should take about {estimated_duration}."` (estimated_duration omitted if not known)
  - Learning: `"{course_name} session starts in {offset_label}. You'll continue from {course_current_progress_label}."`
  - Habit: `"Time for {habit_name}. Completing it keeps your {streak}-day streak alive."` (streak clause omitted if streak is 0)
  - Generic fallback: `"{task_name} starts in {offset_label}."`
  - **No "tap to open" text** — the notification itself is tappable by platform convention; don't waste space stating it.
- **Notification actions** (where the platform supports action buttons): Mark Complete, Snooze 10 min, Open Orbit.
- **Priority levels** (`settings.notification_priority_default`, overridable per-task): Normal / Silent / High.
- **Quiet Hours** (`settings.quiet_hours`, default 22:30–06:30): suppress non-critical notifications in this window; a reminder for something due *today* within quiet hours still fires if marked High/critical.
- **Smart suppression:** don't send a learning reminder if today's learning is already complete; don't repeat a suggestion-style nudge if it's been dismissed multiple times recently (checked against `ai_suggestions.status` history).
- **iOS constraint:** Web Push only works on iPhone if Orbit is added to the Home Screen as a PWA — prompt for this during onboarding and note it in Settings → Notifications if push isn't working.

---

## 16. Key Architecture Decisions (reference table — rationale for each, resolved during the grilling session)

| # | Area | Decision | Why |
|---|---|---|---|
| 1 | Scope | Full feature set from `plan.md`, nothing permanently cut | User explicitly chose full scope over a trimmed MVP |
| 2 | Build order | Dependency order (§4) | Later features (Adaptive AI, Trash, Activity Log) need earlier systems generating real data first |
| 3 | Auth | Single-user, PIN only, no Supabase Auth | Personal single-user app; account auth is pure overhead |
| 4 | PIN security | Rate limiting + lockout | App is internet-facing (needed for push + any-device access); a bare 4-digit PIN is brute-forceable |
| 5 | Category depth | Fixed 3-level schema, not recursive | Matches the UI exactly (3 fixed rows/dropdowns), simpler queries |
| 6 | Task/habit model | Task/Habit + Occurrence split | Enables "one source of truth" — Daily Flow shows occurrences, not duplicated tasks; archive stays archived when AI-suggested |
| 7 | Habit recurrence | Per-day-of-week from day one | Avoids a later migration once real habits (gym Mon/Wed/Fri etc.) exist |
| 8 | Time blocks | Fixed defaults, editable in Settings | Auto-collapse/rollover need concrete hours; but they should be tunable to actual schedule |
| 9 | Rollover | Computed on-the-fly; Night doesn't roll to tomorrow | No cron dependency for basic Daily Flow rendering; "gym at 11pm → 6am" rolling rarely makes sense |
| 10 | Voice | Groq Whisper API | Free tier, fast, OpenAI-compatible, zero self-hosting |
| 11 | Kanban columns | Top-level categories (swim lanes) | Complementary "see everything at once" view distinct from the drill-down column view |
| 12 | Task skip | No skip action, complete/incomplete only | Matches transcript exactly — only habits have the skip pattern |
| 13 | Learning/courses | Course schema built into `tasks` from Phase 1 | Avoids a schema migration when AI course-tracking (Phase 5) arrives |
| 14 | Delete pattern | Soft-delete (`deleted_at`) everywhere from day 1 | Trash (Phase 6) becomes a query over existing data instead of a retrofit across every delete path |
| 15 | Activity log | `events` written from day 1 | Same retrofitting-avoidance logic as Trash |
| 16 | AI execution | LLM tool-calling, fixed tiered action set | Standard, well-supported pattern; explicit/auditable "what can AI do" surface |
| 17 | AI model | Deferred, config value | Not an architecture blocker — set later via Settings |
| 18 | Reminders | Vercel Cron (per-minute) + Web Push | Reminders must fire even when the app isn't open — requires real scheduled infra, unlike rollover |
| 19 | Memory generation | Nightly Vercel Cron analysis job | Keeps Memory fresh without depending on chat/Briefing being opened |
| 20 | Goal linking | Explicit stored `goal_links` | Fast, exact queries; consistent answers across repeated questions |
| 21 | Relationships | Separate schema from `goal_links` | User's explicit choice — different lifecycle/query needs than goal-to-category links |
| 22 | Offline | Full offline support + sync | User's explicit choice, despite the added complexity of a sync/conflict layer |
| 23 | Testing | Comprehensive coverage | User's explicit choice, given AI can autonomously mutate real personal data |
| 24 | Search | Postgres full-text search | No extra infrastructure; sufficient for keyword search across the app's content |
| 25 | Briefing/Reviews | Pre-generated by cron, cached | Instant page loads; reuses the same cron infra as reminders/memory |
| 26 | Notification content | Template-filled, not LLM-generated per send | Keeps the per-minute cron fast/cheap/reliable for time-sensitive delivery |
| 27 | Integrations health | On-demand checks only | Avoids yet another background poller for services not actively in use |
| 28 | Backup/Export | Deferred entirely | Supabase PITR covers disaster recovery meanwhile; not a v1 blocker |
| 29 | Quick Capture | Skips confirmation for safe creates (toast+undo) | Matches transcript's "no forms, just done" framing; only genuinely ambiguous parses ask |
| 30 | AI Explainability | Reasoning stored at generation time | Instant "Why?", and guarantees the explanation reflects actual original reasoning, not a retroactive rationalization |

---

## 17. Explicitly resolved ambiguities/contradictions found in `plan.md`

These were unclear, contradictory, or simply undecided in the raw transcript. Resolutions above are final — do not re-ask about these:

1. **Ctrl+K double-booked** for both Search Everywhere and Quick Capture → unified into one command palette (§3).
2. **Dashboard placement** flip-flopped between "a page" and "a section in Settings" → settled as a Settings subsection (§3, §10).
3. **Activity Log vs. in-app Notification Center** were two near-identical features (both "chronological feed of what happened") → merged into one Activity Log subsection (§3, §10).
4. **Push notification content** contradicted itself (first "no AI, no paragraphs, just actionable reminders," then a request for rich contextual copy like duration/progress/streak) → resolved as **template-filled with real stored context, not LLM-generated at send time** (§15) — satisfies both constraints simultaneously.
5. **Kanban column meaning** was never defined in the transcript at all → defined as top-level-category swim lanes (§8).
6. **Time-block clock boundaries** were never defined → concrete defaults set with Settings override (§5.11, §6).
7. **Task-level skip/cancel** was never mentioned for tasks (only habits) → confirmed absent by design (§5.2).
8. **Whether Learning needs special schema** was left as "figure it out later" → resolved as building course fields into `tasks` from Phase 1 (§5.2).
