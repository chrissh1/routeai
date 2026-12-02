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
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODELS[tier],
        max_tokens: tier === 'quick' ? 1024 : 8000,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await r.json();
    if (!r.ok) {
      console.error('Claude API error', r.status, data);
      return res.status(r.status === 429 ? 429 : 502).json({ error: data?.error?.message || 'Claude API error' });
    }
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return res.status(200).json({ text });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'Could not reach the Claude API' });
  }
}
