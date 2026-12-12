# azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Center
resource provider (`2024-06-01-preview`), generated from
`specs/valid/azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-06-01-preview-.json`.

The OpenAPI document describes 54 operations, and every one of them is exposed
in both the SDK and the MCP server.

- `src/client.ts` — `OrchidClient` (fetch/URL/Headers/AbortController only) plus
  `SDK_ENDPOINTS`, the manifest of every OpenAPI operation.
- `src/mcp.ts` — `MCP_TOOLS`, one semantic MCP tool per operation with a strict
  Zod input schema and an executable handler bound to the SDK client.
- `src/index.ts` — re-exports of the client, MCP server and their types.

Use `accessToken` to send `Authorization: Bearer <token>`; `api-version` defaults
to `2024-06-01-preview` and every list tool accepts an OData `filter`.
