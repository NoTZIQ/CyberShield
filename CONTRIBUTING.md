# Contributing to CyberShield

Thanks for considering a contribution.

## Before opening a change

1. Check existing issues and pull requests to avoid duplicate work.
2. For a substantial change, open an issue first to discuss the approach.
3. Keep changes focused and explain the user-facing impact.
4. Never include credentials, API keys, personal data, or real malicious samples.

## Local setup

- Install Node.js 22 or later.
- Clone the repository.
- Start the app from the application directory:

  ```sh
  cd "CyberS 1.0"
  node serve.mjs
  ```

- Open http://127.0.0.1:8080.

## Checks

Run both existing verification scripts before submitting:

```sh
cd "CyberS 1.0"
node verify.mjs
node verify-workspace.mjs
```

Also check the changed pages in a browser, including keyboard navigation and a narrow viewport when the change affects the interface.

## Pull requests

A useful pull request includes:
- What changed and why.
- How the change was tested.
- Screenshots for significant visual changes.
- Any known limitations or follow-up work.

Do not claim that a detection feature is comprehensive unless it has evidence and tests supporting that claim. Preserve the project's privacy-first defaults and clearly disclose when content is sent to an external AI provider.
