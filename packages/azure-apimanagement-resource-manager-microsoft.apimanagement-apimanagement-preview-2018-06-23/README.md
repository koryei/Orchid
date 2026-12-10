# azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-23

Zero-dependency TypeScript SDK and semantic MCP server for the Azure API Management
AuthorizationServers API (api-version `2018-06-01-preview`).

- Spec: `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-23.json`
- Server: `https://management.azure.com`

## Endpoint parity (6/6 operations)

| Method | Path | Operation |
| --- | --- | --- |
| GET | `.../authorizationServers` | `AuthorizationServer_ListByService` |
| HEAD | `.../authorizationServers/{authsid}` | `AuthorizationServer_GetEntityTag` |
| GET | `.../authorizationServers/{authsid}` | `AuthorizationServer_Get` |
| PUT | `.../authorizationServers/{authsid}` | `AuthorizationServer_CreateOrUpdate` |
| PATCH | `.../authorizationServers/{authsid}` | `AuthorizationServer_Update` |
| DELETE | `.../authorizationServers/{authsid}` | `AuthorizationServer_Delete` |

## Layout

- `src/client.ts` — zero-dependency SDK built on `fetch`, `URL`, `Headers` and
  `AbortController`, exporting `SDK_ENDPOINTS`, `OrchidClient` and `createClient`.
- `src/mcp.ts` — semantic MCP server exporting `MCP_TOOLS` with strict Zod input
  schemas and executable handlers wired to the SDK client.
- `src/index.ts` — re-exports of the client, types and MCP server.
- `test/sdk.test.ts` — mock HTTP, retry/backoff, encoding, abort and MCP handler tests.
