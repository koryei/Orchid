# @orchid/apisguru-microsoft-cognitiveservices-visualsearch

Zero-dependency TypeScript SDK and semantic MCP server for the Microsoft Visual Search API (v1.0).

## Endpoints

| Method | Path                    | OperationId         |
| ------ | ----------------------- | ------------------- |
| POST   | `/images/visualsearch`  | `Images_VisualSearch` |

## SDK

```ts
import { createClient } from "./src/index.js";

const client = createClient({ subscriptionKey: process.env.VISUAL_SEARCH_KEY });
const knowledge = await client.visualSearch({
  knowledgeRequest: { imageInfo: { url: "https://example.com/cat.jpg" } },
  market: "en-US",
  safeSearch: "Moderate",
});
```

The client uses only Web Standards (`fetch`, `URL`, `Headers`, `FormData`, `Blob`, `AbortController`),
retries `429`/`502`/`503`/`504` with `Retry-After` aware exponential backoff, rejects CRLF header
injection, and blocks origin-mismatched URLs.

## MCP

`MCP_TOOLS` exposes the `images_visual_search` tool with a strict Zod `inputSchema` and an executable
handler that forwards to the SDK client.
