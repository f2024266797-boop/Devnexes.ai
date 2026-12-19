# Devnexes AI: production setup

## Local model

Install Ollama, then run:

```powershell
ollama pull qwen2.5vl:3b
```

Set `VITE_OLLAMA_MODEL=qwen2.5vl:3b` in `.env`, then start with `npm run dev`.
The composer discovers the models actually installed in Ollama. Vision-tagged
models support image, screenshot and OCR requests.

## Runtime behavior

- The selected model chooses the smallest useful plan; simple chat has no
  unnecessary nodes.
- Plans are validated for safe node types, unique IDs, dependencies and stages.
- Independent same-stage nodes run concurrently; dependencies remain ordered.
- Responses appear as the model streams. UI writes are limited to animation
  frames so streaming remains responsive, and the red stop control cancels a run.

## Deploy search securely

For Vercel, add `TAVILY_API_KEY` only in Project Settings → Environment
Variables. `/api/search` holds the upstream call server-side. Never use
`VITE_TAVILY_API_KEY`; Vite exposes every `VITE_` variable to a browser.
