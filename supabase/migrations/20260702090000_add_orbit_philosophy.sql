-- Migration: Add orbit_philosophy column to settings table and seed initial content

alter table settings add column if not exists orbit_philosophy text;

update settings
set orbit_philosophy = '- **AI assists. Humans decide.** Orbit proposes schedules, categories, and priorities, but you remain in full control of every commitment.
- **Every recommendation must be explainable.** When AI makes a suggestion or shifts an item, it explicitly shows why.
- **Your memories belong to you.** All context, logs, and preferences are stored locally in Postgres under your sole control.
- **Progress matters more than completion.** Skipped habits and rolled-over tasks are normal parts of life, not failures.
- **Reality is more important than planning.** When your schedule shifts unexpectedly, Orbit adjusts seamlessly without guilt trips.
- **Every decision should reduce decision fatigue.** Smart defaults and automated categorization minimize daily administrative friction.
- **Daily Flow is the center of Orbit.** Everything in the app serves to make your current day focused and actionable.
- **Every piece of data has one source of truth.** No duplicated storage across views. Every UI reflects the same underlying relational tables.
- **AI learns continuously.** Every manual categorization or scheduling correction fine-tunes your future recommendations.
- **AI memories are transparent.** You can inspect, edit, delete, or forget everything the AI knows about you at any time.
- **Orbit grows with you.** It doesn't force you to fit a rigid framework — it molds its behavior to your changing lifestyle.
- **Orbit is forgiving.** Nothing important disappears immediately. Everything uses soft-deletions and leaves a transparent audit trail.

### Four Layers of Safety
1. Confirmation before structural or destructive changes.
2. Explainability for every AI recommendation.
3. Activity Log showing who changed what and when.
4. Trash so nothing important is ever lost by mistake.'
where orbit_philosophy is null or orbit_philosophy = '';
