// Vercel serverless function: forwards RouteAI's planning prompt to the Claude API.
// Your API key stays on the server (set ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables).

const MODELS = {
  quick: process.env.ANTHROPIC_MODEL_QUICK || 'claude-haiku-5-5',
  default: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
};
const MAX_PROMPT_CHARS = 8000;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'ANTHROPIC_API_KEY is not set on the server' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const prompt = typeof body?.prompt === 'string' ? body.prompt : '';
  const tier = body?.tier === 'quick' ? 'quick' : 'default';
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) return res.status(400).json({ error: 'Missing or too-long prompt' });

  try {
    const payload = {
      model: MODELS[tier],
      max_tokens: tier === 'quick' ? 2048 : 16000,
      // No hidden reasoning: the whole token budget goes to the visible answer.
      thinking: { type: 'disabled' },
      system: 'You are the planning engine behind a trip-planner web app. Your reply is parsed by code: output exactly one JSON object in the shape the user message describes, with no prose, no markdown fences and no questions. Be brief. If something is ambiguous, make a reasonable assumption and record it in the JSON.',
      messages: [{ role: 'user', content: prompt }]
    };
    const call = body => fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body)
    });
    let r = await call(payload);
    if (r.status === 400) {
      // Some models don't accept the thinking setting: retry without it.
      const err = await r.clone().json().catch(() => ({}));
      if (/thinking/i.test(err?.error?.message || '')) { delete payload.thinking; r = await call(payload); }
    }
    const data = await r.json();
    if (!r.ok) {
      console.error('Claude API error', r.status, data);
      return res.status(r.status === 429 ? 429 : 502).json({ error: data?.error?.message || 'Claude API error' });
    }
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    // Shows up in Vercel → Logs → Runtime Logs, to help debug odd replies
    console.log(JSON.stringify({ model: data.model, tier, stop_reason: data.stop_reason, usage: data.usage, reply_start: text.slice(0, 300) }));
    return res.status(200).json({ text, stop_reason: data.stop_reason });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'Could not reach the Claude API' });
  }
}
