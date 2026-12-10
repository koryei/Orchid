# LinQR SDK & MCP server package

`@orchid/apisguru-apis-linqr.app-2.0-openapi` is generated from
`specs/valid/apisguru-apis-linqr.app-2.0-openapi.json` (LinQR QR Code API 2.0).

## Layout

- `src/client.ts` — zero-dependency TypeScript SDK built on Web Standards only
  (`fetch`, `URL`, `Headers`, `FormData`, `Blob`, `AbortController`). It exports
  `SDK_ENDPOINTS`, covering 100% of the OpenAPI operations, plus one typed
  method per operation.
- `src/mcp.ts` — semantic MCP server. `MCP_TOOLS` exposes one tool per OpenAPI
  operation with a strict Zod `inputSchema` and an executable `handler` that is
  wired to the SDK client.
- `src/index.ts` — re-exports of the client, its types and the MCP server.

## Request envelopes

Every generation endpoint accepts the same envelope:

    {
      "data":   <payload, required>,
      "image":  { "uri": "icon://appstore", "modules": true },
      "size":   { "width": 200, "quiet_zone": 4, "error_correction": "M" },
      "output": { "filename": "qrcode", "format": "svg" }
    }

`POST /batch/qrcode` wraps an array of envelopes in `items` plus an archive
`output` (`zip` or `tgz`).

## Binary handling

Generation endpoints negotiate `application/pdf`, `application/postscript`,
`image/jpeg`, `image/png`, `image/svg+xml` or `image/webp`; the batch endpoint
returns an archive. The SDK therefore resolves those calls to
`BinaryPayload { contentType, bytes }` instead of attempting to parse JSON.
`DELETE /images/{id}` resolves to `undefined` on `204 No Content`.

The MCP `upload_image` tool takes base64 encoded image content, decodes it into
an `ArrayBuffer` and forwards it to `OrchidClient.imageUpload`, which sends a
`multipart/form-data` request.

## Resilience

Requests retry `429`, `502`, `503` and `504` responses (honouring
`Retry-After`) as well as network failures, with linear backoff controlled by
`maxRetries` and `baseDelayMs`. Every attempt is bounded by `timeoutMs` through
an `AbortController`, and caller `AbortSignal`s are forwarded. Header values are
rejected if they contain CRLF sequences, and `buildUrl` refuses non-HTTP(S)
protocols or origin changes (SSRF guard).

## Authentication

Credentials are supplied by the caller, for example
`new OrchidClient({ headers: { "X-RapidAPI-Key": key } })` or the Byvalue proxy
header `Byvalue-Token`. Nothing is read from the environment and no secret is
ever written to this package.
