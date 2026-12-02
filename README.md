# SLAY-HACKS

A mobile-first productivity app with goals, manageable daily tasks, and Miso, a pixel cat inside an interactive satin-plastic 3D pet.

## Built with

- Next.js App Router, React, and TypeScript
- Three.js and React Three Fiber for the original procedural 3D model
- Convex for reactive task storage
- Plain CSS for the responsive layout

## Run locally

```bash
npm ci
cp .env.example .env.local
npx convex dev
```

Select the existing **slay-hacks** project in **sara-karakas1's team**. Convex populates `.env.local` with the deployment and public URL. In a second terminal:

```bash
npm run dev
```

Open http://localhost:3000. On PowerShell, use `Copy-Item .env.example .env.local` instead of `cp` if preferred. The original checkout already has its ignored `.env.local` configured.

Without `NEXT_PUBLIC_CONVEX_URL`, the app uses local browser storage.

## The first version

- The navbar above the first card opens separate To-dos (`/`), Goals (`/goals`), Mood (`/mood`), Check-in (`/check-in`), and Pet (`/pet`) pages. Only the chosen section is shown, so the workspace no longer stacks every card into one long scroll. The shared layout keeps the pet and unfinished task/check-in inputs mounted during navigation; direct links, refresh, and browser Back/Forward work.
- Drag the shell horizontally and release it to swing the pet on its pink bead chain.
- Press the three physical device buttons or the accessible controls below it to feed, play, or nap.
- Add, complete, filter, and delete tasks. Completing one makes Miso celebrate.
- First visits show an introduction and a separate naming step. Miso is the default; blank names reset to Miso. Names (up to 24 characters) can be edited in the pet chooser and persist in Convex, or browser storage in local mode, without resetting progress.
- The LCD offers original 16 × 16 Cat, Bunny, and Face only characters, with the existing pet reactions and action messages. Change the character in the pet chooser; the choice persists alongside appearance settings.
- Waiting tasks give the pet a gentle sad expression after two overdue days, or three days for undated tasks. Completing a task cheers it up for a day. This changes only the expression: no XP, food, happiness, or accessories are lost. Existing undated local tasks without a creation timestamp are not assumed to be old.
- System reduced-motion preferences are respected.
- The flat background defaults to peach pink with a crisp pixel edge along the bottom. The lower-left controls select background style, one of five colours, or one of five Tamagotchi shapes. Choices are saved on this browser.
- All five pixel scenes are available: Pixel Edge, Clouds, Meadow, Ocean, and Starlight. Their gentle stepped animations include the bottom pixel edge, drifting clouds, moving leaves and flowers, small waves, and twinkling stars. Motion pauses with the system's reduced-motion preference. The vector artwork is generated locally in `src/components/pixel-background.tsx` and needs no image downloads.
- Open the pet chooser to select a shape and its shell colour. Original, Cherry Red, Dusty Rose, Butter, Sage, Sky, Lavender, and Pearl are available. Each of the five shapes remembers its own colour; background colour remains an independent choice. Old saved appearance settings remain compatible.
- Original whole-apple, egg, heart, star, and cat shells are generated in `src/components/pet-model.tsx` and `src/lib/model-geometry.ts`. They have smooth curved surfaces, case seams, tonal recessed buttons, a screen gasket, LCD glass, and fine-grain satin materials under balanced studio lighting. WebGL is required for 3D; the task list also works without it.
- The [BlenderKit Tamagotchi reference](https://www.blenderkit.com/asset-gallery-detail/c5906a4c-883a-4532-bf58-c4d90dd80060/) was inspected during refinement. Its download endpoint was unavailable, so no BlenderKit model is bundled or redistributed.

## Convex

### Goals and AI planning

The existing task list now includes **Today & overdue**, **Upcoming**, and **All dates**. Goal tasks show their goal, duration, difficulty, suggested date, dependencies, and available XP. Standalone tasks keep working without a goal.

Create a goal in **Your goals**, enter its starting point and daily time, then generate a plan. The preview supports editing task titles, durations, dates, difficulty, milestone titles, and dependencies; adding or removing steps; regeneration; and approval. Ready previews can be reopened after refresh. Nothing is inserted into `goals`, `milestones`, or `tasks` until approval. You can also save a goal without generating a plan.

Goal details can be edited. Archiving hides its tasks from the active list while preserving records, progress, and rewards; restoring brings them back.

Configure AI secrets on the **Convex backend**, never in `NEXT_PUBLIC_*` variables:

```bash
# Omit the value to enter the key interactively, without shell-history exposure.
npx convex env set OPENAI_API_KEY
npx convex env set OPENAI_MODEL gpt-5.4-mini
npx convex dev --once
```

`OPENAI_MODEL` is configurable and defaults to `gpt-5.4-mini`. The action calls OpenAI's Responses API with strict structured output, `store: false`, bounded input/output, refusal/error handling, an 80-second timeout, runtime validation, and dependency checks. API error bodies and keys are never sent to the frontend. Goal details and relevant task context are sent to OpenAI only when planning is requested. See [OpenAI's structured-output guide](https://developers.openai.com/api/docs/guides/structured-outputs).

`convex/ai.ts` contains `generateGoalPlan` and `breakIntoTinySteps`; internal functions in `convex/planning.ts` reserve idempotent requests and manage draft results. A workspace can start at most 10 new AI requests per hour and retry a failed request up to four attempts. Concurrent requests with the same identifier do not trigger duplicate model calls.

The scheduler respects existing open tasks, dependencies, available time, and low energy/motivation. Low check-ins use 60% of the entered daily time, with a five-minute minimum. Sessions are capped at 60 minutes (15 for Tiny Steps). It explains a deadline overrun and suggests a later date. Approval validates the edited workload again and never silently shifts dates. Changing a goal's daily-time settings does not automatically rewrite its existing tasks.

### Pet progress and Tiny Steps

Task completion, progress updates, reward-event insertion, and pet updates happen in one Convex mutation. Task rewards are 10/20/30 XP for easy/medium/hard, milestone rewards are 50 XP, and goal rewards are 100 XP. Goal completion also unlocks a persistent little-star keepsake. The current level is `1 + floor(XP / 100)`.

Reward keys are unique per source event. Undoing and redoing completion, network retries, repeat approvals, and refreshes cannot repeat rewards. Already-completed legacy tasks do not gain retroactive XP by undo/redo. Pet happiness and food only increase or remain unchanged; there is no inactivity decay, death, penalty, or loss of earned XP. Milestone and goal achievement records remain earned when work is reopened.

**Make smaller** opens an editable Tiny Steps preview for incomplete tasks. Approval retains the original task as a parent, keeps relationships and completed work, and conserves its XP budget across the new steps. Dependencies on the original task resolve when its steps are finished. A stale preview cannot overwrite a task that has since changed or been completed.

The daily check-in records energy and motivation. Low levels offer comfort and activate Tiny Steps Mode, which sorts smaller incomplete tasks first. A two-minute break is timed and validated by the backend; rest receives positive reinforcement once per day. Reactions are driven only by newly returned mutation events, never by loading reward history, so a refresh doesn't replay celebrations. The existing screen, controls, chain, appearance choices, and reduced-motion behavior are retained.

### Mood journal

**Your days in colour** records a separate 1–5 feeling: Rough (rose), Low (peach), Okay (yellow), Good (light green), or Great (sage). Save today's mood, edit it later, or select a past day to fill it in. Future dates cannot be logged.

The month calendar uses actual weekdays and day numbers. The year view follows the reference journal: months across the top and days 1–31 down the side, with impossible dates such as February 31 left unavailable. Entries are stored against the real `YYYY-MM-DD` date, not the number of days since joining. A first entry on the 17th colours the 17th; earlier unlogged days stay blank.

Mood is an optional field on the existing `checkIns` table. Old check-ins are not assigned a mood automatically, and saving a mood preserves energy, motivation, break timing, and pet rewards. Calendar dates follow the browser's local day; the backend validates date and score ranges and scopes all records to the current workspace.

### Data and identity compatibility

The schema adds `goals`, `milestones`, `pets`, `rewardEvents`, `checkIns`, and `planDrafts`. New task fields are optional; no existing data is deleted or migrated away. Deletion now retains a hidden task record so references and reward history remain consistent. Goal, milestone, parent-task, workspace, event-key, and request-key indexes support the relationships.

There was **no account authentication provider in the original repository**. This implementation preserves the original random browser-workspace capability, rather than inventing a login or changing providers. Every public record operation validates the workspace and checks record ownership; private context and draft-finalization functions remain internal. This is capability isolation, not verified account identity. Anyone who possesses a workspace capability has access to that workspace. Add account authentication before a public multi-user release or storing sensitive account data; clearing browser storage creates a new workspace.

The initial development deployment is **adjoining-jaguar-309** in **Europe / Ireland**.

[Project dashboard](https://dashboard.convex.dev/t/sara-karakas1/slay-hacks)

`convex/schema.ts` defines the task table and owner index. `convex/tasks.ts` implements validated queries and mutations. A random workspace capability stored in the browser isolates each browser's tasks. This prototype does not have account login or cross-device identity; add authentication before extending it with private account data or sharing. Clearing site storage creates a new workspace.

No access tokens or environment files are committed. Generated Convex types are committed so a fresh clone can type-check before connecting a deployment.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

`npm test` runs the existing Node tests plus Convex backend tests. Coverage includes legacy task compatibility, ownership rejection, atomic/idempotent plan approval, dependency ordering, reward deduplication, archive/restore, workload limits, stale Tiny Steps previews, conserved XP, check-in and break events, structured AI drafts, malformed AI output, and missing credentials. AI HTTP responses are mocked in tests; no API key or paid calls are required to run them.

## Deploying later

Pushes go to `main` on [Sarschi03/SLAY-HACKS](https://github.com/Sarschi03/SLAY-HACKS). To host the app, connect that repository to a Next.js host and configure `NEXT_PUBLIC_CONVEX_URL`. For production, create a production Convex deployment with `npx convex deploy` and use its URL. GitHub source hosting itself does not run the Next.js app.

Google Fonts supplies DM Sans, with a local sans-serif fallback when unavailable. The reference images guided the original procedural model and sprite; they are not redistributed in the repository.
