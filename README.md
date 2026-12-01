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

Without `NEXT_PUBLIC_CONVEX_URL`, the app uses local browser storage.

## The first version

- Drag the red shell horizontally and release it to swing the pet on its pink bead chain.
- Press the three physical device buttons or the accessible controls below it to feed, play, or nap.
- Add, complete, filter, and delete tasks. Completing one makes Miso celebrate.
- The LCD animates an original 16 × 16 cat sprite, with blinking, bobbing, and action messages.
- System reduced-motion preferences are respected.
- The flat background defaults to peach pink with a crisp pixel edge along the bottom. The lower-left controls select background style, one of five colours, or one of five Tamagotchi shapes. Choices are saved on this browser.
- The pixel background is ready; the other four background slots are reserved for future supplied artwork.
- Original apple, egg, heart, star, and cat shells are generated in `src/components/pet-model.tsx` and `src/lib/model-geometry.ts`. They have smooth curved surfaces, case seams, recessed buttons, LCD glass, and physically based materials under studio lighting. WebGL is required for 3D; the task list also works without it.
- The [BlenderKit Tamagotchi reference](https://www.blenderkit.com/asset-gallery-detail/c5906a4c-883a-4532-bf58-c4d90dd80060/) was inspected during refinement. Its download endpoint was unavailable, so no BlenderKit model is bundled or redistributed.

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

The unit tests cover title validation, pendulum stability, pixel sprite bounds, appearance restoration, and geometry validity for all five shells. Browser checks cover WebGL rendering, task creation/completion/deletion, filters, persistence, browser isolation, pet controls, all appearance options, and narrow layouts.

## Deploying later

Pushes go to `main` on [Sarschi03/SLAY-HACKS](https://github.com/Sarschi03/SLAY-HACKS). To host the app, connect that repository to a Next.js host and configure `NEXT_PUBLIC_CONVEX_URL`. For production, create a production Convex deployment with `npx convex deploy` and use its URL. GitHub source hosting itself does not run the Next.js app.

Google Fonts supplies DM Sans, with a local sans-serif fallback when unavailable. The reference images guided the original procedural model and sprite; they are not redistributed in the repository.
