// Vercel serverless function: POST /api/generate-job
// Proxies ONE Gemini 2.5 Flash call that writes a delivery mission for
// Neon Harbour. The API key lives ONLY in the GEMINI_API_KEY environment
// variable on Vercel — it is never sent to, or stored in, the client.
// The game is fully playable without this endpoint (offline fallback jobs).
//
// Request body: { prompt: string, npcId: string, difficulty: 1|2|3 }
// Response:     { job: <validated mission JSON> } or { error: string }

interface JobJson {
  item: string;
  twist: string;
  dialogue: string;
  payout: number;
  timeLimit: number;
  fragile: boolean;
  pickupLandmarkId: string;
  dropoffLandmarkId: string;
}

const LANDMARK_IDS = new Set([
  'dock-gate', 'fish-hall', 'crane-yard', 'ferry-pier',
  'noodle-alley', 'lantern-square', 'spice-stall', 'tea-house',
  'weld-shop', 'parts-depot', 'old-factory', 'scrap-yard',
  'gull-park', 'seaview-flats', 'library', 'clinic',
  'central-plaza', 'harbour-bridge',
]);

function validJob(raw: unknown): raw is JobJson {
  if (!raw || typeof raw !== 'object') return false;
  const o = raw as Record<string, unknown>;
  return (
    typeof o.item === 'string' && o.item.length > 0 &&
    typeof o.twist === 'string' && o.twist.length > 0 &&
    typeof o.dialogue === 'string' && o.dialogue.length > 0 &&
    typeof o.payout === 'number' && o.payout >= 10 && o.payout <= 200 &&
    typeof o.timeLimit === 'number' && o.timeLimit >= 30 && o.timeLimit <= 240 &&
    typeof o.fragile === 'boolean' &&
    typeof o.pickupLandmarkId === 'string' && LANDMARK_IDS.has(o.pickupLandmarkId) &&
    typeof o.dropoffLandmarkId === 'string' && LANDMARK_IDS.has(o.dropoffLandmarkId) &&
    o.pickupLandmarkId !== o.dropoffLandmarkId
  );
}

function extractJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(text.slice(start, end + 1)) as unknown;
    } catch {
      return null;
    }
  }
}

export default async function handler(req: Request): Promise<Response> {
  const headers = { 'Content-Type': 'application/json' };
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // No key configured — the client falls back to hand-written jobs.
    return new Response(JSON.stringify({ error: 'LLM not configured' }), { status: 503, headers });
  }
  let body: { prompt?: string };
  try {
    body = (await req.json()) as { prompt?: string };
  } catch {
    return new Response(JSON.stringify({ error: 'Bad JSON body' }), { status: 400, headers });
  }
  if (!body.prompt || typeof body.prompt !== 'string' || body.prompt.length > 4000) {
    return new Response(JSON.stringify({ error: 'Missing or invalid prompt' }), { status: 400, headers });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: body.prompt }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 512,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return new Response(JSON.stringify({ error: 'LLM request failed' }), { status: 502, headers });
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    const job = extractJson(text);
    if (!validJob(job)) {
      return new Response(JSON.stringify({ error: 'LLM returned an invalid job' }), { status: 502, headers });
    }
    return new Response(JSON.stringify({ job }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: 'LLM request timed out' }), { status: 504, headers });
  } finally {
    clearTimeout(timeout);
  }
}
