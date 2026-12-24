# ryuk

A food journal for one person, built for a phone. Photograph a meal or describe it, let a model you supply break it into ingredients, then check the portions before they reach the diary.

Ryuk is a self-hostable PWA. The diary lives in the browser. Model API keys stay in a `.env` file on the PC that hosts it; the browser never sees them. There is one password, no hosted database and no subscription.

## What it does

- Estimate meals from a photo, a description, or both through any OpenAI-compatible endpoint with vision support.
- Review every ingredient and gram before logging. Remove what the model got wrong.
- Track calories, protein, carbs and fat against editable targets.
- Mark training days in the journal to raise that day's calories and carbs by a deliberately low estimate.
- Track fiber, sodium, potassium, calcium, iron, vitamin C and vitamin D, and choose which of them the journal shows.
- Set a cut, maintenance or bulk with a weekly goal. A check on weekly average weight suggests new calories after two weeks off goal.
- See 7-day or 30-day intake, weight trend and average nutrient coverage.
- Search a small built-in food library offline, or log a meal from numbers you already know.
- Keep meals, weights, targets and photos in IndexedDB with a local mirror for instant reloads.
- Export a JSON backup and import it on another install.
- Install it to the home screen and reopen it offline. A Node server proxies AI requests and serves the built app.

Food values are reference estimates. AI estimates are approximations. Ryuk is not a medical device and does not give medical advice.

## Run it

You need Node.js 22.12 or newer.

```bash
npm install
npm run build
npm start
```

Open `http://127.0.0.1:8787`.

For development, `npm run dev` starts Vite on port 5173 and the API proxy on port 8787. Vite forwards `/api` to the proxy.

To host it in Docker:

```bash
docker compose up --build -d
```

Open `http://127.0.0.1:3000`. Set `RYUK_PORT` to use another host port. The container serves the app and the AI proxy; it does not store diary data.

Ryuk asks for one shared password, `RYUK_PASSWORD`, and keeps each browser logged in for a year. The password protects the AI endpoint and your API keys. The diary itself lives in each browser and still opens there offline, without the password. Ten wrong passwords block new logins for 15 minutes. Changing the password and restarting logs every device out. On the public internet, use HTTPS so the password is not sent in the clear.

Camera capture and home-screen installation on phones need HTTPS, except on `localhost`. Terminate TLS with Caddy, nginx, Traefik or Tailscale Serve.

### Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8787` | Port for the Node server |
| `HOST` | `0.0.0.0` | Address the Node server listens on |
| `RYUK_PASSWORD` | | Password for opening Ryuk, required |
| `DEEPSEEK_API_KEY` | | DeepSeek key |
| `OPENROUTER_API_KEY` | | OpenRouter key |
| `OPENAI_API_KEY` | | OpenAI key |
| `GEMINI_API_KEY` | | Google Gemini key |
| `CUSTOM_BASE_URL` | | Base URL of a custom endpoint that needs a key |
| `CUSTOM_API_KEY` | | Key sent to `CUSTOM_BASE_URL` only |

Put these in a `.env` file next to `package.json`; `.env.example` is a template. `npm start`, `npm run dev` and Docker Compose all read it. Restart after a change (`docker compose up -d` for Docker).

## Connect a model

Add your provider's API key to `.env` on the hosting PC and restart Ryuk. Then open **You → AI model**. Pick a provider preset or enter any endpoint that implements `POST /chat/completions` with OpenAI-style image content. Set the model name. Local models that do not need a key can use the Ollama preset or a custom endpoint.

| Provider | Base URL | Model |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com` | `deepseek-flash` |
| OpenRouter | `https://openrouter.ai/api/v1` | `google/gemini-2.5-flash` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
| Ollama | `http://localhost:11434/v1` | `llama3.2-vision` |

`deepseek-flash` reads photos and works with **Reasoning** on or off; off is cheaper and faster. For DeepSeek, Ryuk sends the switch as `thinking: {"type": "enabled"}` or `{"type": "disabled"}`. Other providers get `reasoning: {"enabled": true}` or `false`. Turn Reasoning off for models such as `gpt-4o-mini` and `gemini-2.5-flash` if they reject it or answer with empty content. If a reasoning model spends its whole output budget thinking, the server still extracts the meal JSON from the reasoning text.

A local Ollama server is reached from the Ryuk server, not from the browser. Run Ryuk on the same machine as Ollama, or point the preset at an address the server can reach.

The browser sends the request to `/api/ai/chat` on your Ryuk server. The server adds the key that belongs to that provider URL and returns the answer. It does not log requests or store your diary. If you deploy behind a reverse proxy, that proxy may log request metadata; configure it accordingly.

The estimate request includes the meal photo and description only when you press Estimate. Nothing is sent while you are writing or choosing a photo.

## Data

- Meals, weights, targets, settings and 360 px meal thumbnails are stored in IndexedDB under `membra`.
- A JSON copy is written to `localStorage` under `membra:state` so a reload never races the database write. The copy is updated synchronously. If localStorage fills up, photos are left out of that copy.
- Exporting writes a readable JSON file named `ryuk-backup-YYYY-MM-DD.json`.
- Importing replaces the current diary, targets and units.
- Clearing site data or uninstalling the browser removes everything. Keep an exported backup.

## Development

```bash
npm run dev          # Vite plus the API proxy
npm run build        # type check and production build
npm start            # serve dist and /api on port 8787
npm test             # nutrition, parser, backup and unit tests
npm run test:server  # AI proxy and login tests
npm run test:e2e     # Playwright tests against a production build
npm run check        # type check, unit tests, proxy tests and build
```

Playwright needs a Chromium browser the first time:

```bash
npx playwright install chromium
```

### Stack

React 19, TypeScript, Vite 7, Workbox through `vite-plugin-pwa`, and a Node HTTP server with no runtime dependencies. The UI is custom CSS with bundled fonts. Each design is one file in `src/designs`, listed in `src/lib/theme.ts`; pick one under **You → Preferences**. No fonts or assets come from a CDN.

### Layout

```text
src/
  components/   sheets, entry rows, model form, confirmations
  flows/        add, capture, entry detail, weight and target sheets
  lib/          nutrition math, local storage, AI parsing, food library, backups
  screens/      Today, Diary, Trends, You
  designs/      one stylesheet per selectable design
server/
  index.mjs     static app, health endpoint, AI proxy
  ai-proxy.mjs  OpenAI-compatible forwarding and errors
  auth.mjs      password check and session cookie
e2e/            Playwright flows for logging, AI, settings, offline and small screens
```

## License

MIT. See [LICENSE](LICENSE).
