# SLAY-HACKS

A mobile-first to-do app with Miso, a little pixel cat inside a glossy, interactive 3D apple pet.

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

Without `NEXT_PUBLIC_CONVEX_URL`, the app uses local browser storage and labels that mode in the task panel.

## The first version

- Drag the red shell horizontally and release it to swing the pet on its pink bead chain.
- Press the three physical device buttons or the accessible controls below it to feed, play, or nap.
- Add, complete, filter, and delete tasks. Completing one makes Miso celebrate.
- The LCD animates an original 16 × 16 cat sprite, with blinking, bobbing, and action messages.
- Sound is optional and off by default. System reduced-motion preferences are respected.
- The model is generated in `src/components/pet-scene.tsx`; it needs no external model or image assets. WebGL is required for 3D; the task list also works without it.

## Convex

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

The unit tests cover title validation, pendulum stability, and the pixel sprite bounds. The initial implementation was also checked in a headless browser for WebGL rendering, task creation/completion/deletion, filters, persistence, browser isolation, pet controls, and narrow layouts.

## Deploying later

Pushes go to `main` on [Sarschi03/SLAY-HACKS](https://github.com/Sarschi03/SLAY-HACKS). To host the app, connect that repository to a Next.js host and configure `NEXT_PUBLIC_CONVEX_URL`. For production, create a production Convex deployment with `npx convex deploy` and use its URL. GitHub source hosting itself does not run the Next.js app.

Google Fonts supplies DM Sans and Space Grotesk, with local sans-serif fallbacks when unavailable. The reference images guided the original procedural model and sprite; they are not redistributed in the repository.
