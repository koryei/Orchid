# @orchid/apisguru-elevenlabs

Zero-dependency TypeScript SDK and semantic MCP server for the ElevenLabs API,
generated from `specs/valid/apisguru-apis-elevenlabs.io-1.0-openapi.json`.

## Layout

- `src/client.ts` - `ElevenLabsClient` built on `fetch`, `URL`, `Headers`,
  `AbortController` and `FormData`, plus the `SDK_ENDPOINTS` manifest covering
  all 19 OpenAPI operations.
- `src/mcp.ts` - `MCP_TOOLS`, one Zod-validated tool with an executable handler
  per endpoint, mirroring `SDK_ENDPOINTS` one to one.
- `src/index.ts` - re-exports of the client, the MCP server and their types.
- `test/sdk.test.ts` - stateful mock HTTP tests for the SDK and the MCP tools.

## Usage

```ts
import { createClient } from "@orchid/apisguru-elevenlabs";

const client = createClient({ apiKey: process.env.XI_API_KEY });
const { voices } = await client.getVoices();
```

Every request sends the `xi-api-key` header when an API key is configured.
Retries use exponential backoff for `429`, `502`, `503` and `504` responses and
honour the `Retry-After` header. Path parameters are percent-encoded and the
resolved URL origin is pinned to the configured base URL.

## Endpoint manifest

The authoritative machine-readable manifest is `SDK_ENDPOINTS` in
`src/client.ts`; `MCP_TOOLS` in `src/mcp.ts` exposes the same `(method, path)`
pairs with strict Zod input schemas.
