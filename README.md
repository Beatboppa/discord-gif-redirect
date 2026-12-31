# Discord GIF Redirect Builder

This is an independent, configurable implementation inspired by the uploaded `fakediscordgif` example.

## Behavior
- `GET /g/<slug>.gif` returns the uploaded GIF when the request user-agent looks like a Discord preview crawler.
- A regular browser request to the same URL receives an HTTP 302 redirect to the configured destination.
- This is intended to reproduce the preview-versus-browser behavior shown in the reference project. Discord can change crawler behavior, so compatibility is not guaranteed.

## Run locally
Requires Node.js 18+.

```bash
npm install
npm start
```

Open http://localhost:3000, upload a GIF, and enter an `http://` or `https://` destination.

## Use in Discord
A localhost URL is not reachable by Discord. Deploy this app to a public host with HTTPS, then create the link from the deployed site and paste the generated URL into Discord.

## Notes
- GIF upload limit: 15 MB.
- Data is stored in `data/gifs/` and `data/links.json`.
- This demo has no authentication. Do not expose its creation dashboard publicly without adding authentication/rate limits.
- Use only for transparent, legitimate sharing. Do not use the differing preview/visitor behavior to disguise malicious or misleading destinations.
