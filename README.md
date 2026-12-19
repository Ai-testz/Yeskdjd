# Askly

A static AI chat interface using the Nish Productions free streaming API and its `random:free` model selection. Conversations are saved in the browser's local storage; requests are sent to the external AI provider. Avoid sending sensitive information. Availability and rate limits depend on that provider.

## Deploy on Netlify

Connect this repository and select the branch containing the app. Leave the build command empty and set the publish directory to `.`. The Netlify redirect proxies `/api/chat` to the external streaming API; no API key or build step is required. Run locally with the Netlify CLI (`netlify dev`) to use that proxy.
