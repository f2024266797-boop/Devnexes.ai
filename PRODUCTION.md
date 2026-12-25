# Devnexes AI

Use npm ci and npm run dev on localhost. Set GROQ_API_KEY_1 for chat, planning and image analysis and GEMINI_API_KEY_1 for code in .env. Optional slots 2 and 3 rotate within the same provider. Use GROQ_MODEL and GEMINI_MODEL to choose models. Tavily search is optional.

The Vite development and preview servers relay local .env credentials through a loopback-only endpoint. Keep .env private. Restart Vite after changing keys. Static production deployments require user-provided keys in API Keys settings. Those overrides are saved on the device. Use a protected backend before sharing hosted credentials. Vercel search uses api/search.js and TAVILY_API_KEY.

Use /code or Canvas Code to explicitly request an artifact. Code edits use the latest file in that conversation. Chat stays on Groq. OpenRouter Free handles research and verification when an OpenRouter key is configured. The optional Free vision backup switch in API Keys allows the current image and question to be sent to OpenRouter when Groq is temporarily unavailable or rate limited. This also applies to individual ZIP images and OCR checks. Run npm run build to refresh dist.

Chat history and selected archive data stay in local browser storage. Clearing site data removes them. Image galleries and previews use the saved files on the device. Cloud analysis requires a provider. Previewing a file does not request cloud analysis.
