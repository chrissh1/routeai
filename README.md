# RouteAI Trip Planner

A door-to-door trip planner. The front end is `index.html`. The AI calls go through `api/plan.js`, a Vercel serverless function that calls the Claude API with your key.

## Deploy on Vercel
1. Put these files in a GitHub repo (index.html, api/plan.js, vercel.json, package.json).
2. On vercel.com, choose Add New → Project, import the repo, and click Deploy. No build settings are needed.
3. In the project, go to Settings → Environment Variables and add `ANTHROPIC_API_KEY` with your key from console.anthropic.com.
4. Redeploy (Deployments → ⋯ → Redeploy) so the key takes effect.

Optional: set `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`) or `ANTHROPIC_MODEL_QUICK` (default `claude-haiku-5-5`) to use different models.

Without a key, the site still loads and shows the built-in sample Paris → Amsterdam trip.

## Cost
Every search is billed to your Anthropic account. Set a monthly spend limit in the Anthropic Console. If the link is public, remove the key or pause the project after your demo.
