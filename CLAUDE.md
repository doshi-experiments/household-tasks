# CLAUDE.md

Guidance for Claude Code (claude.ai/code) working in this repository.

## Never publish PII or sensitive information

Nothing personal or sensitive goes to GitHub, under any circumstances, without Rishabh's direct approval of that specific content. That covers files, commit messages, branch names, pull requests, issues, comments, release notes, screenshots and test fixtures, and it applies even while a repository is private: every repository on this account is public or will be.

- Personal data: names other than Rishabh's public name (household members, pets, friends), email addresses, phone numbers, home addresses, the city or neighbourhood the household lives in, dates of birth, health or care providers.
- Financial data: account or card numbers, balances, real transactions, statements, payees and merchant strings, amounts and dates from real data, which banks or cards are held, anything from bank exports or Actual Budget.
- Secrets and infrastructure: `.env` contents, API keys, tokens, passwords, private hostnames and IP addresses, Tailscale names, Home Assistant entity names and user ids, chat ids.
- Anything copied from a real export, inbox, database or log. A file named "example" or "sample" must be invented, not trimmed from real data.

Commit identity: author and commit only as `doshi-experiments <311927837+doshi-experiments@users.noreply.github.com>`. Run `git config user.email` before the first commit in any checkout, and never put a personal address in a `Co-authored-by` trailer.

Commit messages and pull request text are as public as the code. Describe what changed and why, not the real data that prompted it: no real merchants, amounts, transaction dates, account names or people, even as examples.

Use synthetic fixtures instead. Before every commit and push, check the staged diff, any new untracked files and the message itself for this kind of content. If something looks sensitive, or you are unsure, stop and ask; do not commit it, push it or open a pull request with it. Earlier approval of a different change does not cover this one. Git history is permanent: a leak can only be removed by rewriting history and recreating the repository.

## What this is

The household's task and shopping service, running live as the Dockge stack `/opt/stacks/tasks` on the household Docker host (its LAN address is `TASKS_BIND_ADDR` in `.env`). It sends real reminders to real phones, the family Telegram group and the house speakers. `README.md` is the source of truth for behaviour, configuration and the change log; read the section for a feature before changing it, and add a dated change-log entry for any behaviour change.

## Rules that matter here

- **This directory is production.** A deploy is `docker compose up -d --build tasks`. Commit before and after a change; git is the rollback.
- **Never print `.env` values.** List keys with `cut -d= -f1 .env`. `.env`, `data/` and anything with `.bak` in its name stay out of git (`.gitignore`).
- **Never send a notification to test something** (no `POST /api/admin/test-notify`, no forced `/api/admin/run` with `dry:false`, no completing or snoozing real tasks) without the user's go-ahead. Pushes are critical alerts on family phones and Telegram messages reach the whole family.
- **Homelab never notifies.** `Tasks.open_tasks()` returns household tasks only, and every reminder, summary, spoken line, the calendar feed and `/api/summary` read from it. A new notifying path must start there too, never from `Tasks.list()`.
- **Night mode is sacred.** Nothing may push or speak while HA's night-mode switch (`QUIET_ENTITY`) is on (`Scheduler.quiet`). Any new send path must go through `Scheduler.deliver` and a `_due_slot` check. The one approved exception (2026-10-26): a nagging task's escalation (`nag_push` once past `nag.escalate_at`) is a critical alert and goes out in night mode; its earlier repeats still wait.
- **Try UI interactions on a scratch copy**, never the live data: back up `data/tasks.db` with the SQLite backup API, run a second container on another port with `DB_PATH` pointing at the copy and `NOTIFY_ENABLED=false HA_TOKEN= BOT_TOKEN= HA_SWITCH_TASKS=`, test there, then remove it.
- **Keep the ledger names.** Scheduler job and `notifications.kind` names still say `p0_push` / `p1_overdue`; renaming them would let today's reminders send twice.
- **Old priority words stay accepted.** The bot and HA may send `p0`–`p3` or `critical`; `parse_priority` maps them (`critical`/`p0` = High + alarm).

## Commands

```bash
docker compose build tasks && docker run --rm --network none tasks-tasks python -m unittest discover tests   # 124 offline tests
docker compose up -d --build tasks
docker compose logs --since=30m tasks | grep -E 'sent|dry-run|failed|WARNING'
T=$(grep ^TASKS_API_TOKEN= .env | cut -d= -f2-)
B=http://$(grep ^TASKS_BIND_ADDR= .env | cut -d= -f2-):8040
curl -s -H "Authorization: Bearer $T" "$B/api/digest/preview?kind=evening"   # what a summary would say
```

**Not on this host (2026-10-29):** scratch copies of the service and headless-Chromium screenshots pushed the LXC's load past 100 and restarted it. Verify with the offline tests (with `-v "$PWD/app:/app/app:ro" -v "$PWD/tests:/app/tests:ro"` on the existing image, no rebuild needed) and read-only GETs against live, then ask the user to look at the page. The recipe below is kept for a bigger host only.

Visual checks: screenshots of the live pages with headless Chromium (a throwaway Node image with `chromium` and `puppeteer-core`, run with `--network host`) are the way to look at the UI here; set `localStorage` keys `tasks-me`, `tasks-view-<tab>`, `tasks-period-<tab>`, `tasks-appearance` before loading. Read-only page loads are fine on live; anything that clicks Done, Snooze or drags goes to the scratch copy.

## Architecture

- **`app/schedule.py`**: pure date rules. Kinds `none`, `interval` (from last done), `rrule` (fixed). `parse_phrase` turns words into a schedule; `apply_flex` does weekend flex (Mon–Thu → Friday); occurrences are identified by `nominal_due`, the next one comes from `cursor`. Unit-tested in `tests/test_schedule.py`. Areas: a category is `household` or `homelab`, and a task takes its category's area; homelab tasks add a `stage` (idea, next, doing).
- **`app/tasks.py`**: the task rows. Create, patch, complete, skip, snooze; `serialize` adds `state`, `eff_due`, `occurrence`, `schedule_text`. Listeners fire after commits (the scheduler uses them to clear pushes, flip the Dog Meds switch and refresh HA's calendar).
- **`app/scheduler.py`**: one asyncio minute tick. Alarm pushes, nagging repeats and escalations (`nag_push`, in the day's voice, plus `roll_over` skipping a nagging task's missed day at midnight), High-overdue pushes, morning and evening summaries, the spoken fallback. Every send goes through `deliver` and the `notifications` ledger (unique per task, kind, day and channel).
- **`app/voices.py`**: the house's voices, one a day (`voice_of_day`): fixed lines for every reminder, summary head and button; `Today.line` swaps in a one-off task's stored HA-written line (`voice_lines`, written by `Scheduler.prepare_lines` from 05:00).
- **`app/aisles.py`**: pure shopping rules. `classify(title)` gives a department; departments give the category, `CATEGORY_STORES` the usual store, and `LAYOUTS` each store's aisles (`GENERIC_LAYOUT` for stores with none). Unit-tested in `tests/test_aisles.py`. `app/shopping.py` fills blanks from it.
- **`app/staples.py`**: the product each household word means. `norm` folds case, accents, punctuation and plurals; `closest` forgives small typos (Damerau distance by length, same first letter, ties refused). `Staples.resolve` runs inside `Shopping.add`: a named product teaches the word's usual or goes on that item only with `ask_usual`; `set_product` is a correction; `settle` drops the question when both products are the same catalogue code. Unit-tested in `tests/test_staples.py`.
- **`app/pcx.py`, `app/prices.py`**: Loblaw's undocumented PC Express web API, anonymous with the static web key (`PCX_API_KEY`), one request every 2 s; 401/403 raise `PcxBlocked` and are never retried. `Prices.link` matches a staple's product to the catalogue once (`pick`/`score`), `autopick` picks one for an item nobody named a product for (`pick_plain`), `refresh` checks linked products by code at every `PCX_STORES` store (weekly in `Prices.run`, its own asyncio task, never in the reminder tick; the Shopping tab's button via `start`), `view` builds the list's quotes. It never notifies. Tested offline with a fake client in `tests/test_prices.py`; never call the real API from tests.
- **`app/web.py`**: FastAPI routes, auth middleware, hooks for HA, `/calendar.ics`, and the built SPA.
- **`app/store.py`**: SQLite schema; `_migrate` applies schema changes on start. Add new migrations there, never by hand.
- **`app/ha.py`, `app/bot.py`**: Home Assistant REST (notification hub script, speech, switches, calendars) and ingest-bot's `/tasks-message`.
- **`frontend/src`**: React. `main.jsx` (tabs and routes), `tasks.jsx` (page, period filter, shared actions), `board.jsx` (generic dnd-kit `Board`; `TaskBoard` = priority columns), `homelab.jsx` (the progress board), `table.jsx` (sort, filters, inline edits), `snooze.jsx`, `task-form.jsx` with `schedule-builder.jsx` and `nag.jsx`, `shopping.jsx` with `prices.jsx` (product and price lines, the price summary), `history.jsx`, `celebrate.jsx`, `tasks.css`.

## Design

- **Change the design system, not this app.** A look or component the system doesn't have (a size, a variant, a new control) goes into `@doshi-experiments/design-system` as a release, and this app then moves onto it. Since 0.16.0 every control comes from its `/ui` components (shadcn's shape on Base UI, styled by Tailwind CSS v4): pickers are `SelectField`, `DateField` and `TimeField` (never native select/date/time inputs), toasts are `toast(title, description, {action})` under `ToastProvider`, the alarm is `Toggle`, the snooze menu is `DropdownMenu`, tabs are `NavTabs`/`NavTab`, tables use `Table`'s parts. `src/ui.jsx` holds the app's repeated compositions of those parts (`Notice`, `EmptyState`, `TextField`, `CheckboxField`, `FormDialog`, `MenuButton`); they add no look of their own. Nothing imports `/react` or uses a `ds-*` class except the `ds-button` utility on the New task links. The board is the one app-made piece.
- **Styles.** `src/app.css` is Tailwind, then the release's `tailwind.css`, then `tasks.css` unlayered, so its layout rules still win where they place a shared component; it finds them by `data-slot` (`[data-slot=page-title]`, `[data-slot=field]`…), never by class. Its element defaults (paragraph and h2 margins, h2 size, link underline: what the browser gave before Tailwind's reset) sit in `@layer base`, so a component's own classes win. A class used only in `index.html` needs that file in `app.css`'s `@source` (the body's `fibre` texture).
- Use the design system's components and tokens (`@doshi-experiments/design-system`, public at github.com/doshi-experiments/design-system: its tarball sits in `frontend/vendor/` on this host and is gitignored, so don't commit it; its README and `docs/identity.md` live at `/opt/stacks/design-system`). To upgrade, use the design-system repository's `npm run rollout -- --only household-tasks` (it writes the tarball into `frontend/vendor/` without committing it), or build one from its repo (`git archive` + `npm pack`); swap the `package.json` path and rebuild the lockfile. A rebuilt tarball with an unchanged version keeps npm's cached copy: drop the package's lockfile entry and `node_modules/@doshi-experiments` first. Check the lockfile with both `npx -y npm@10.9.2 ci` and the image's npm 11.
- Felt rules followed here: underline tabs for local navigation (no global header in this private app), segmented controls for two-way switches, raised pills for buttons, pressed-in for fields only (don't nest recessed surfaces), stitched dashed rules to group form sections. The signal (0.7) is a red gradient under white text and is only ever a fill; text in that hue uses `action-link`. Error red must always come with its tinted background and words (use an error `Badge`), never bare red text, so it can't be mistaken for the brand.
- Copy: sentence case, plain verbs, the action's name repeated in its outcome ("Done: …", "Snoozed … until …").
- Check phone width (390px) and dark mode for any layout change.

## Related systems

- **ingest-bot** (`/opt/stacks/ingest-bot`, its own CLAUDE.md): the Telegram bot. Its `app/tasks_client.py` is this service's client and list backend; its `tools/migrate_to_tasks.py` imported the old lists.
- **Home Assistant**: the objects described in `ha/` live in HA, not here. Change them through HA's config API or UI, then re-export the installed version into `ha/local/` (gitignored) and keep the `ha/` templates in step, with `<PLACEHOLDERS>` instead of this house's entity names, user ids or addresses.
- **No personal or house details in git** (this repo is public): no people's or pets' names, places, accounts, LAN IPs, tailnet names, HA entity names or user ids in tracked files, test data included (tests use Alex and Sam, UTC). Commits are authored as `doshi-experiments` with the GitHub noreply address (repo-local git config). Addresses come from `.env` (`TASKS_BIND_ADDR`, `HA_URL`); before committing, `git grep -nE '([0-9]{1,3}\.){3}[0-9]{1,3}|ts\.net|@[a-z0-9-]+\.[a-z]{2,}'` and a search for the family's names should find nothing.
- **Teable / Vikunja**: the old list apps, frozen for rollback; this service replaced them.
