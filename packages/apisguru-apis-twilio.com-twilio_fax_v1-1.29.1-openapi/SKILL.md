---
name: apisguru-apis-twilio-com-twilio-fax-v1-1-29-1-openapi
description: Call the Twilio - Fax API (version 1.29.1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliofaxv1-1.29.1-openapi. Use when a task mentions Twilio - Fax or operations such as ListFax, ListFaxMedia, FetchFaxMedia.
---

# Twilio - Fax

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Fax API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_fax_v1-1.29.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_fax_v1-1.29.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://fax.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (6)

- `ListFax` — `GET /v1/Faxes`: Retrieve a list of all faxes.
- `ListFaxMedia` — `GET /v1/Faxes/{FaxSid}/Media`: Retrieve a list of all fax media instances for the specified fax.
- `FetchFaxMedia` — `GET /v1/Faxes/{FaxSid}/Media/{Sid}`: Fetch a specific fax media instance.
- `DeleteFaxMedia` — `DELETE /v1/Faxes/{FaxSid}/Media/{Sid}`: Delete a specific fax media instance.
- `FetchFax` — `GET /v1/Faxes/{Sid}`: Fetch a specific fax.
- `DeleteFax` — `DELETE /v1/Faxes/{Sid}`: Delete a specific fax and its associated media.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_fax_v1-1.29.1-openapi/`.
