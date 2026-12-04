# Neon Harbour — Build Log

## 2026-12-04 14:30 EST — Scaffold
- Project scaffolded: Phaser 3.90 + TypeScript + Vite. `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, favicon.
- GitHub token verified (Hateem-Hussain-01). Repo name `neon-harbour` confirmed free. Vercel connector: connected.

## 2026-12-04 ~15:00 EST — Game built (v1, complete playable loop)
- Full game written per research/game-ideas.md: Boot/Menu/Game/Summary scenes; city (4 districts, 18 landmarks, traffic, police); job lifecycle (board → pickup → deliver); heat + AI director; NPC memory/reputation in localStorage; LLM client (`/api/generate-job`, Gemini 2.5 Flash proxy) + 12-template deterministic fallback; Web Audio synth SFX; touch controls; day/night; minimap.
- `npm run build` passes (tsc + vite). Bundle: ~1.25 MB JS (Phaser), gzip ~337 KB.

## 2026-12-04 ~15:30 EST — Playability verified (headless Chromium, real browser)
- Served `dist/` locally, drove it in headless Chromium (Playwright): menu → job board → accept → pickup → deliver → board reopens → shift summary. Verified: cash $119 on a perfect delivery, reputation 50→56, NPC memory persisted (fondness 50→62), leaderboard entry saved, 0 console errors.
- Bugs found + fixed by actually looking at screenshots:
  - Buildings rendered as white rectangles — root cause: headless Chromium has no WebGL so Phaser fell back to the Canvas renderer, which ignores `setTint`. Fix: colours now BAKED into generated textures (one solid texture per palette colour, coloured ring/arrow variants). City renders correctly in both renderers.
  - Two landmarks (Central Plaza, Harbour Bridge) were inside building blocks, unreachable — moved onto road intersections. Player spawn moved onto the (1400,1400) intersection, facing east along the road.
  - Confetti emitter created per delivery with `emitting: true` would emit forever — changed to one-shot `explode()`. Skid particles created a new emitter every frame — replaced with one reusable emitter.
  - Job-board skeleton subtitle stayed "AI is writing new jobs…" after render — now updates. Menu scooter crossed the description text — moved to the top. Summary leaderboard overlapped the stats block — spacing fixed.
- Known test-environment notes: the 4x HTTP 502 console errors in local preview are the `/api/generate-job` calls (vite preview has no serverless function) — the game correctly falls back to offline jobs. Menu Enter key was flaky in headless runs (click START is reliable); the LLM path itself is untested live (no Gemini key configured yet — needs `GEMINI_API_KEY` in Vercel env vars; the proxy validates JSON server-side and the client falls back on any failure).

## 2026-12-04 ~15:45 EST — GitHub repo created + pushed
- Public repo created: https://github.com/Hateem-Hussain-01/neon-harbour
- Pushed via Git Data API in 4 chunks (seeded via Contents API first — Data API refuses blobs on a zero-commit repo, 409). Verified: remote tree 30/30 blobs match local SHAs. Head commit `a4a8e38`.
- Follow-up commit: README deploy section (Vercel instructions).

## 2026-12-04 ~15:50 EST — Vercel deploy BLOCKED
- Vercel connector returns 403 on every project/deploy call: "Not authorized: Trying to access resource under scope huffys-projects. You must re-authenticate to this scope" (teamId `team_hXBeIJ7TVgSiHt3JHSuSasot`). `authorize_team_access` has no reviewed permission binding for this subagent, so the re-auth link cannot be issued here. Needs the main agent / Eman to re-authorize the Vercel connection to the huffys-projects team scope, then: create project `neon-harbour` (framework Vite, build `npm run build`, output `dist`), optionally set `GEMINI_API_KEY`, deploy. No live demo URL yet — do not invent one.
