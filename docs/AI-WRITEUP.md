# AI Write-up — Neon Harbour

For the Starfield Labs Ultimate AI Game Hackathon submission.

## AI tools and models used

| Use | Tool / model | How |
|---|---|---|
| **Mission generation** | **Google Gemini 2.5 Flash** (free tier) | One API call per job slot (max 3 per board refresh). Prompt includes the customer persona, the player's relationship with that customer, district and difficulty. Reply is strict JSON (`responseMimeType: application/json`), validated against a schema on the server (`api/generate-job.ts`) and again on the client (`src/ai/prompts.ts`). Invalid output falls back to a hand-written job. |
| **NPC behaviour** | Deterministic memory system (not an LLM) | Each customer tracks deliveries, perfect/late/damaged counts, fondness, regular/blacklist status in `localStorage`. Greetings, tips and job availability change from that state. The LLM prompt is *fed* the relationship state, so generated dialogue matches the memory. |
| **Adaptive difficulty** | Deterministic AI Director (in-engine) | `src/systems/heat.ts` scales traffic density and police patrols to player skill (reputation + deliveries) and police heat. No model call — explainable, real-time, zero latency. |
| **Development assistance** | Muse (Meta) | Code scaffolding and review assistance during the build. All game design, names, dialogue, art direction and final code decisions are the author's. |

## What the AI does that a script cannot

- **Missions are genuinely new each board refresh.** Same customer, same district, different twist, item, dialogue and timing — the LLM invents within the schema instead of picking from a list.
- **NPCs react to history.** The prompt carries the relationship state, so a customer you disappointed talks to you differently from one you delighted — and the game remembers it across sessions.
- **The city adapts.** The director changes traffic and police pressure to the player's actual skill, so the same map plays differently for a first-timer and a veteran.

## Reliability design

- The LLM is **never on the critical path**: jobs generate while the board is open, never while driving; a 6-second client timeout and one retry; every failure path lands on the deterministic fallback generator.
- The game is **fully playable with zero API calls** — verified by playing with the API disabled.
- The API key lives **only** in the `GEMINI_API_KEY` Vercel environment variable. It is never in the repo, never in the client bundle, and never logged.

## Cost

Gemini 2.5 Flash free tier. A board refresh is ≤ 3 short calls (~150 input tokens, ~120 output tokens each). No player data is sent to the model — only the fictional persona, district and difficulty.
