# Neon Harbour — AI Courier of the Living City

A top-down open-city courier game built for the **Starfield Labs Ultimate AI Game Hackathon** (30 Nov 2026 – 31 Jan 2027). Drive a scooter through Neon Harbour, a fictional neon port city. Every customer is an AI character with a memory: deliver well and they tip and return; mess up and the city remembers. LLM-written missions, adaptive police heat, one more delivery.

**Play it:** live demo on Vercel (link in the repo description once deployed) — no login, no install, no API key needed from the player.

## Deploy to Vercel

```bash
vercel --prod
# or: import the repo in the Vercel dashboard (framework: Vite,
# build command: npm run build, output directory: dist)
```

Optional — live AI missions: set `GEMINI_API_KEY` in the Vercel project
environment variables (get a free key at https://aistudio.google.com/).
Without it the game still works fully on hand-written fallback jobs.

> Inspired by the open-city driving fantasy. **Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.** Every name, place, character, sprite and sound in this repo is original work. No GTA or third-party assets of any kind.

## How to play

You are **Ria "Dash" Kapoor**, an independent courier on a battered scooter.

1. **Pick a job** from the job board (click, or press `1` / `2` / `3`).
2. **Ride to the pickup** (yellow ring) — follow the arrow and the minimap.
3. **Deliver to the drop-off** (green ring) before the timer runs out.
4. **Get paid + rated.** Perfect deliveries raise your reputation and make customers tip more. Late or damaged deliveries do the opposite — customers can become regulars, or blacklist you.
5. **Watch the heat.** Crashes and reckless driving raise police heat. At high heat, harbour police chase you — getting busted costs a fine and time.
6. A shift lasts **5 minutes**. Earn as much as you can, then see your grade.

### Controls

| Action | Key |
|---|---|
| Drive | `W` / `↑` accelerate, `S` / `↓` brake & reverse |
| Steer | `A` / `D` or `←` / `→` |
| Boost | `Shift` (drains the boost meter, refills when not boosting) |
| Pick a job | `1` / `2` / `3` or click |
| Pause | `P` or `Esc` |
| Mute | `M` |
| Mobile | On-screen buttons appear on touch devices |

## The AI — three layers, and it is the game

1. **LLM Mission Generator.** Every job on the board can be written live by **Gemini 2.5 Flash** through a tiny Vercel serverless proxy (`api/generate-job.ts`). One prompt per job: customer persona, relationship with Dash, district, difficulty. The reply is strict JSON, validated against a schema on both server and client. Jobs marked **✦ AI-WRITTEN** came from the model.
2. **NPC memory.** Every customer remembers your last deliveries (in `localStorage`). Repeat customers greet you differently, tip differently, become **regulars** (premium jobs, +50% tips) or **blacklist** you after repeated late/damaged deliveries. The city visibly changes across sessions.
3. **AI Director.** A deterministic in-engine director scales traffic density and police patrols to your skill (reputation + deliveries) in real time — rubber-banding without cheating. Police heat rises with crashes and decays with clean driving.

**The game never depends on the LLM.** A deterministic hand-written fallback generator (`src/ai/fallbackJobs.ts`, 12 templates × 8 NPCs × 18 landmarks) makes the game **100% playable with zero API calls**. If the proxy is down, slow, or returns bad JSON, the board fills with fallback jobs and the game plays on. No API key is needed to play, and no key is ever shipped in the client.

## Tech stack

| Layer | Choice |
|---|---|
| Engine | Phaser 3.90 + TypeScript + Vite |
| Hosting | Vercel (static site + one serverless function) |
| LLM | Gemini 2.5 Flash via `api/generate-job.ts` (key in `GEMINI_API_KEY` env var only) |
| Fallback | Hand-written job templates (in-repo, deterministic) |
| Persistence | `localStorage` (NPC memory, save, leaderboard) |
| Art | Original pixel art, generated in code (`BootScene.ts`) — no external images |
| Audio | Web Audio API synthesis (`src/utils/audio.ts`) — no audio files |

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

### Enable live AI missions (optional)

The game works fully without this. To get LLM-written jobs locally:

1. Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/).
2. Run the dev server and the Vercel function locally, e.g. with `vercel dev`, with `GEMINI_API_KEY` set in `.env.local` (never commit it).
3. On Vercel, set `GEMINI_API_KEY` in the project environment variables — the key stays server-side; the client only ever calls `/api/generate-job`.

## Project structure

```
neon-harbour/
├── api/
│   └── generate-job.ts        # Vercel serverless: Gemini call, JSON validation
├── src/
│   ├── main.ts                # Phaser config, boot
│   ├── scenes/
│   │   ├── BootScene.ts       # generates all textures (original pixel art)
│   │   ├── MenuScene.ts       # title, how-to-play, AI status, leaderboard
│   │   ├── GameScene.ts       # the city + driving + loop
│   │   └── SummaryScene.ts    # shift summary + grades
│   ├── systems/
│   │   ├── city.ts            # tilemap, districts, traffic + police spawners
│   │   ├── jobs.ts            # job lifecycle state machine
│   │   ├── heat.ts            # police heat + AI director
│   │   └── reputation.ts      # NPC memory, ratings, leaderboard
│   ├── ai/
│   │   ├── client.ts          # calls /api/generate-job, timeout + fallback
│   │   ├── prompts.ts         # mission-generation prompt + JSON schema
│   │   ├── fallbackJobs.ts    # hand-written jobs (offline mode)
│   │   └── types.ts           # Job / NpcMemory model
│   ├── data/
│   │   ├── npcs.ts            # 8 recurring personas
│   │   └── districts.ts       # 4 districts + 18 landmarks
│   ├── ui/                    # (HUD lives in GameScene; dialogue via message bar)
│   └── utils/
│       ├── rng.ts             # seeded random
│       └── audio.ts           # Web Audio synth SFX
├── docs/
│   ├── AI-WRITEUP.md          # tools/models used (submission)
│   └── SUBMISSION.md          # title/short/long + submission checklist
└── public/
    └── favicon.svg
```

## Credits

- **Design & code:** Muhammad Hateem Hussain (solo)
- **Engine:** Phaser 3 (MIT)
- **LLM:** Google Gemini 2.5 Flash (free tier), via a serverless proxy
- All city names, characters, dialogue, art and audio are original.

## Licence

MIT — see `LICENSE` (code). Game content (names, characters, dialogue) is original work by the author.
