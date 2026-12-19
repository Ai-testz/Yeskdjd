# Askly

A lightweight AI chat interface using the Nish Productions free streaming API and its `random:free` model selection. Conversations are saved in the browser's local storage; requests are sent to the external AI provider. Avoid sending sensitive information. Availability and rate limits depend on that provider.

Deploy on Vercel; `vercel.json` proxies `/api/chat` to the upstream API. No API key or build step is required. For local development, use `vercel dev` so the rewrite works.
