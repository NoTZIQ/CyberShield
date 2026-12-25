# CyberShield

CyberShield is a GitHub Pages-compatible workspace for defensive phishing triage. It scores visible evidence, keeps original scan inputs out of history, and gives users optional AI providers for follow-up explanations.

## Run locally

Use Node.js 22 or later.

```sh
node serve.mjs
node verify.mjs
node verify-workspace.mjs
```

Open `http://127.0.0.1:8080`. Use an HTTP preview for the assistant because browser module imports and local model connections require an appropriate origin. The rule-based scanner works without model downloads, network lookups, or an API key.

## Workspace

- Public landing page with synthetic samples that run through the production detection engine.
- Operations dashboard showing saved-scan risk distribution, 7- or 14-day activity, and recent scans.
- Message, URL batch, and email header analyzers with practice inputs, evidence, risk scoring, defensive recommendations, and redacted JSON.
- Searchable history with risk and type filters, two-scan comparison, individual deletion, and CSV export.
- Printable reports from the latest redacted assessment, saved summaries, or pinned redacted reports.
- AI workspace with provider checks, streamed responses, cancellation, chat search and management, file-to-draft import, and optional local conversation storage.
- Threat field guide with synthetic practice cases, response checklists, and twelve academy lessons with recorded progress.
- Local toolkit with password review and generation, URL and Base64 transformations, SHA-256, JSON formatting, email headers, IP and domain analysis, and a response checklist.
- Light, dark, and system appearance, a motion preference, settings import/export, and workspace data removal.

## AI providers

### Browser AI

1. Open CyberShield AI and choose **Browser AI**.
2. Run **Check provider** on a WebGPU-capable browser with an available adapter.
3. Choose a listed model and send a message to start the download. The status and progress bar reflect WebLLM callbacks. A subsequent request can reuse the loaded model or cached artifacts.

Browser AI uses a pinned WebLLM module from jsDelivr plus model artifacts from the model hosts permitted on the assistant page. Use browser site-data controls to remove cached model artifacts. [WebLLM setup](https://webllm.mlc.ai/docs/user/get_started.html)

### Ollama

1. Install Ollama and pull a local model suitable for the computer.
2. Keep Ollama bound to loopback. Allow the exact frontend origin in `OLLAMA_ORIGINS` if necessary, and restart Ollama after changing it.
3. Choose **Local AI**, enter the loopback port, check the provider, and select a model returned by Ollama. Use the local preview if a hosted page is blocked from accessing your local network.

[Ollama model listing](https://docs.ollama.com/api/tags) · [Ollama chat](https://docs.ollama.com/api/chat)

### Optional OpenAI proxy

The included proxy is designed for one user on a trusted local machine. Serve the frontend locally, copy `.env.example` to an untracked `.env`, set `OPENAI_API_KEY`, `OPENAI_MODEL`, and `CYBERSHIELD_ORIGIN`, and run:

```sh
node --env-file=.env cloud-proxy.mjs
```

The proxy binds to `127.0.0.1:8787` and accepts requests from the configured browser origin. It validates payloads, caps request and output sizes, limits concurrency and rate, and times out upstream calls. Choose **Cloud AI**, check the provider, and review the cloud-sharing checkbox before each request. API usage can incur charges. A public multi-user proxy would need authentication, per-user quotas, monitoring, and an appropriate deployment configuration.

## Architecture and privacy

- `security.js` contains deterministic URL, header, and message analysis.
- `workspace.js`, `styles.css`, `console.css`, and `workspace-product.css` implement the shared workspace.
- `app.js` renders scanner results, dashboard activity, history, and reports.
- `assistant.js` manages assistant state and disclosure. `ai-providers.js` implements model discovery and streaming. `cloud-proxy.mjs` holds the optional server-side integration.
- `toolkit.js`, `academy.js`, `intelligence.js`, and `data-settings.js` implement their respective pages.

Scan history is opt-in and retains up to 30 timestamps, analysis types, and scores. The latest redacted assessment and response checklist progress use session storage. Assistant transcripts are saved only when requested. Raw inputs can still be part of a chat transcript if you send them. Scan handoffs show the redacted evidence before attaching it. Toolkit input and synthetic training cases do not enter scan history.

Scanners never fetch submitted destinations or execute attachments. Model output is rendered using text nodes and safe code containers. The risk index describes visible indicators, not the probability of a compromise. Sender trust, live reputation, URL reachability, and attachment contents are outside the detector’s scope.

## GitHub Pages

The outer `CyberS/` directory is the Git checkout. Commit the frontend files and `.nojekyll` there, then configure Pages to deploy from your chosen branch at `/(root)`. Navigation and assets use relative paths. Open a direct page URL to verify delivery under the repository prefix. Never commit `.env`, API credentials, or downloaded model artifacts.

For screenshots, open the landing page and dashboard, run a seeded practice scan with summary saving enabled, and capture desktop and mobile viewport widths using browser developer tools.

## Troubleshooting

- **No browser models:** confirm browser WebGPU support and available GPU memory. Try a smaller model, Ollama, or the rule-based scanner.
- **Local provider blocked:** verify the port, allowed origin, and browser local-network permissions.
- **Cloud provider failure:** confirm the proxy is running, credentials are valid, the configured model is accessible, and the frontend origin matches exactly.
- **No dashboard data:** opt in to saving a summary while scanning. The landing demo never saves scans.
- **Email analysis scope:** uploaded email files are read as text. MIME parts, encoded bodies, and attachments are not decoded. Threat practice cases are simulated. There is no live threat feed.
