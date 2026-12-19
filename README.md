# Askly

A static AI chat interface using the Nish Productions free streaming API and its `random:free` model selection. Conversations are saved in the browser's local storage; requests are sent directly to the external AI provider. Avoid sending sensitive information. Availability and rate limits depend on that provider.

Serve these files on GitHub Pages or any static host. The browser must be allowed to access the external API by its CORS policy; if the provider does not allow the site's origin, a separate backend controlled by you will be required. No API key or build step is required.
