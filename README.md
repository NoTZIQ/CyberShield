# CyberShield

CyberShield is a browser-based defensive security workspace for reviewing suspicious messages and links. It helps users understand visible warning signs before deciding what to do.

> **Important scope note:** CyberShield is an indicator-based triage aid, not an antivirus product, a malware sandbox, or a live threat-intelligence service. A low score does not prove that a message or destination is safe.

## What it can do

- **Phishing and smishing triage:** review pasted emails, SMS messages, and chat text for urgency, credential requests, payment pressure, impersonation language, and other suspicious signals.
- **URL review:** parse HTTP(S) addresses and flag visible indicators such as link shorteners, unusual hostnames, embedded credentials, redirects, and possible brand impersonation.
- **Email-header review:** inspect visible sender and reply-to domains and summarize SPF, DKIM, and DMARC results when those fields are present.
- **Reports and history:** optionally save redacted scan summaries locally, compare assessments, export CSV data, and print reports.
- **Learning and response tools:** use synthetic practice cases, defensive checklists, and a security field guide.
- **Optional AI explanations:** connect Browser AI, a local Ollama instance, or a separately configured local OpenAI proxy.

## What it does not do

- It does not download or open submitted links.
- It does not inspect, execute, or scan attachments for malware. The file input accepts text-based `.txt` and `.eml` content only; it reads that content as text.
- It does not perform live domain reputation checks, URL reachability checks, DNS lookups, or threat-feed queries.
- It does not decode full MIME messages, encoded email bodies, or attachment contents.
- It cannot verify a sender's identity or guarantee that a message is legitimate.

Treat every score as a summary of the indicators visible to the rules engine, not as a probability of compromise. Verify important requests through a separate, trusted contact method.

## Run locally

Requirements: **Node.js 22 or later**.

```sh
cd "CyberS 1.0"
node serve.mjs
```

Open http://127.0.0.1:8080.

Run the automated checks in a second terminal:

```sh
cd "CyberS 1.0"
node verify.mjs
node verify-workspace.mjs
```

The rule-based scanners work locally without an API key or model download.

## Optional AI providers

- **Browser AI** downloads a selected model in a supported browser. Model files are hosted externally; see the in-app provider notes before enabling it.
- **Ollama** connects to a local Ollama service. Keep the service bound to loopback and allow only the exact frontend origin.
- **OpenAI proxy** is an optional single-user local integration. Copy `.env.example` to an untracked `.env`, set the values, then run:

  ```sh
  node --env-file=.env cloud-proxy.mjs
  ```

  The proxy listens on `127.0.0.1:8787`. Review the cloud-sharing consent prompt before sending any content. API usage may incur charges. Do not deploy this development proxy as a public multi-user service.

Never commit `.env`, API keys, passwords, tokens, or downloaded model files.

## Project layout

The application is in [CyberS 1.0](CyberS%201.0/README.md). That guide contains detailed setup, architecture, privacy, and troubleshooting notes.

Key files include:

- `security.js` — deterministic message, URL, and header analysis.
- `workspace.js` and `app.js` — shared interface, scan results, dashboard, history, and reports.
- `assistant.js` and `ai-providers.js` — optional AI provider workflow.
- `cloud-proxy.mjs` — optional local OpenAI proxy.
- `verify.mjs` and `verify-workspace.mjs` — automated checks.

## Privacy

Scan summaries are saved only when the user opts in. The application keeps scan data in browser storage on the current device; it is not a hosted account or synchronized cloud history. Assistant conversations are stored only when the user chooses the remember option. Content sent to an AI provider leaves the local browser, so review the provider and consent settings before sending it.

See [SECURITY.md](SECURITY.md) for vulnerability reporting and [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## Project status

CyberShield is under active development. Detection rules are heuristic and may produce false positives or miss threats. Review the methodology and limitations in the application before relying on a result.
