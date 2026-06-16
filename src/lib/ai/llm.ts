// ── LLM client via OpenRouter (OpenAI-compatible) ──────────────────────────
// Uses OPENROUTER_API_KEY if present. Spreads load across a pool of free
// models by trying them in a RANDOM order each request — so no single model
// gets hammered, and if one is rate-limited (429) we fall through to the next.
//
// Latency safety: each model call is bounded by PER_MODEL_TIMEOUT_MS (via
// AbortController) so a hanging free model can't stall the request, and the
// whole chain is bounded by OVERALL_DEADLINE_MS. If nothing responds in time,
// aiGenerate() returns null and the caller falls back to its own logic.

function apiKey(): string | undefined {
	return import.meta.env.OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY;
}

// Per-model and overall time budgets (ms).
const PER_MODEL_TIMEOUT_MS = 20000;
const OVERALL_DEADLINE_MS = 40000;

const MODEL_POOL = [
	'openai/gpt-oss-120b:free',
	'openai/gpt-oss-20b:free',
	'google/gemma-4-31b-it:free',
	'google/gemma-4-26b-a4b-it:free',
	'nvidia/nemotron-3-ultra-550b-a55b:free',
	'nvidia/nemotron-3-super-120b-a12b:free',
	'moonshotai/kimi-k2.6:free',
	'qwen/qwen3-next-80b-a3b-instruct:free',
	'meta-llama/llama-3.3-70b-instruct:free',
	'nousresearch/hermes-3-llama-3.1-405b:free',
	'cognitivecomputations/dolphin-mistral-24b-venice-edition:free',
];

// These respond fast and reliably — try them first so a user-facing request
// gets an answer quickly, then fall through to the shuffled rest for variety.
const FAST_LANE = ['openai/gpt-oss-20b:free', 'openai/gpt-oss-120b:free'];

export function aiAvailable(): boolean {
	return Boolean(apiKey());
}

// Fisher–Yates shuffle (new array) for even load distribution.
function shuffled<T>(arr: T[]): T[] {
	const a = [...arr];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

async function callModel(
	key: string,
	model: string,
	prompt: string,
	temperature: number,
	timeoutMs: number,
): Promise<{ ok: boolean; text?: string; hardFail?: boolean }> {
	const siteUrl = import.meta.env.PUBLIC_SITE_URL || 'http://localhost:4321';
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
			method: 'POST',
			headers: {
				'Authorization': `Bearer ${key}`,
				'Content-Type': 'application/json',
				'HTTP-Referer': siteUrl,
				'X-Title': 'FindMyAts',
			},
			body: JSON.stringify({
				model,
				messages: [{ role: 'user', content: prompt }],
				temperature,
				max_tokens: 2048,
			}),
			signal: controller.signal,
		});

		// 401/403 = bad key → stop the whole chain
		if (res.status === 401 || res.status === 403) {
			console.error(`[openrouter] auth error ${res.status} — check OPENROUTER_API_KEY`);
			return { ok: false, hardFail: true };
		}
		if (!res.ok) {
			// 429 / 404 / 5xx → just try the next model
			return { ok: false };
		}
		const data = await res.json();
		const text = data?.choices?.[0]?.message?.content ?? '';
		return text ? { ok: true, text } : { ok: false };
	} catch {
		// Network error or abort (timeout) → try the next model
		return { ok: false };
	} finally {
		clearTimeout(timer);
	}
}

export async function aiGenerate(prompt: string, opts?: { temperature?: number }): Promise<string | null> {
	const key = apiKey();
	if (!key) return null;

	const temperature = opts?.temperature ?? 0.5;

	// Fast lane first, then any env-specified model, then the shuffled rest
	// (de-duplicated) so load still spreads across all free models.
	const preferred = import.meta.env.OPENROUTER_MODEL || process.env.OPENROUTER_MODEL;
	const rest = shuffled(MODEL_POOL.filter((m) => !FAST_LANE.includes(m)));
	const ordered = [...FAST_LANE, ...(preferred ? [preferred] : []), ...rest];
	const chain = [...new Set(ordered)];

	const startedAt = Date.now();

	for (const model of chain) {
		const remaining = OVERALL_DEADLINE_MS - (Date.now() - startedAt);
		if (remaining <= 0) break; // overall budget exhausted
		const timeoutMs = Math.min(PER_MODEL_TIMEOUT_MS, remaining);

		const r = await callModel(key, model, prompt, temperature, timeoutMs);
		if (r.ok && r.text) return r.text;
		if (r.hardFail) break;
	}
	return null; // every model failed/timed out → caller uses deterministic fallback
}
