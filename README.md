<p align="center">
  <a href="https://iranrouter.com/en"><img src="./assets/icon.svg" alt="IranRouter n8n Node" width="64" height="64"></a>
</p>

# @iranrouter/n8n-nodes-iranrouter

Official **n8n community node** for the [IranRouter API](https://iranrouter.com/en) (`iranrouter.com`).

This node integrates n8n workflows directly with a single service — the **IranRouter API** (`https://iranrouter.com/v1`), providing authenticated access to 500+ models through one `ir-` API key and Rial wallet billing.

> Looking for the Persian guide? See the official documentation on [iranrouter.com/fa/docs/guides/tools/n8n](https://iranrouter.com/fa/docs/guides/tools/n8n).

## Features

- **Zero runtime dependencies** — uses n8n's built-in `httpRequestWithAuthentication`
- **Dedicated `IranRouter API` credential** with built-in connection test (`GET /v1/models`, zero token cost)
- **Operations:**
  - **Chat Completion** (`POST /v1/chat/completions`) with system prompt, `maxTokens`, `temperature`, and optional `JSON Mode`
  - **List Models** (`GET /v1/models`) returning sorted, unique model IDs accessible to your IranRouter API key
- **Security & error hygiene:** HTTPS enforcement (HTTP allowed only for loopback), blocks accidental `/chat/completions` or `/anthropic` URL suffixes, redacts API keys from error messages, and supports `continueOnFail()`
- **Offline TDD test suite** running on Node.js 22+ (`node --test`) with zero API cost

## Installation & Setup in n8n

1. In n8n, open **Settings → Community Nodes** and install `@iranrouter/n8n-nodes-iranrouter` (once published on npm), or build locally with `npm install && npm run build`.
2. Create an **IranRouter API** credential:
   - **API Key:** your `ir-...` key from [iranrouter.com](https://iranrouter.com/en) (recommended: use a dedicated key with a daily budget limit per workflow)
   - **Base URL:** `https://iranrouter.com/v1` (stop at `/v1`)
3. Add the **IranRouter** node to your workflow and select **Chat Completion** or **List Models**.

> Prefer n8n's built-in OpenAI node? See the [IranRouter n8n documentation](https://iranrouter.com/en/docs/guides/tools/n8n).

## Free Plan vs Pay-as-you-go

- **Free plan:** use `:free` model IDs such as `deepseek/deepseek-v4-flash:free`.
- **Pay-as-you-go key:** drop `:free` (e.g. `deepseek/deepseek-v4-flash`) or pick any model from [iranrouter.com/en/models](https://iranrouter.com/en/models). Calling a `:free` ID on a pay-as-you-go key returns `HTTP 403 model_plan_only`.

## Development & Offline Verification

```bash
npm test      # Offline unit tests (zero API cost)
npm run build # Compiles TypeScript and copies icon & codex metadata to dist/
```

## Contributing & Security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
