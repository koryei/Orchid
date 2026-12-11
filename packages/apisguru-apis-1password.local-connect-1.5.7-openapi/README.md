# 1Password Connect SDK and MCP server

A small TypeScript toolkit for the **1Password Connect** API, version 1.5.7.
It contains two things:

- a **software development kit (SDK)** — ready-made functions that call the API for you;
- a **Model Context Protocol (MCP) server** — the same operations described as tools that an AI assistant can pick up and call.

Both live in the package `@orchid/apisguru-apis-1password.local-connect-1.5.7-openapi`.
The SDK has no runtime dependencies: it uses only Web Standards that are already built into modern JavaScript runtimes (`fetch`, `URL`, `Headers`, `AbortController`). The MCP layer uses `zod` to check the shape of tool inputs.

## What 1Password Connect is

1Password Connect is a self-hosted REST service that sits in front of your 1Password vaults.
A **vault** is an encrypted container of **items** (logins, passwords, API keys, notes and so on), and items can carry **files**.
The API lets you read and change that data over HTTP.

## Where the SDK talks

The Connect server is normally reached at `http://localhost:8080`.
The SDK exports that address as `DEFAULT_BASE_URL`, and you can point it anywhere else with the `baseUrl` option.
The published OpenAPI document also lists `http://1password.local` and `http://localhost:8080/v1` as server addresses.

## Authentication

Connect uses a **bearer token**: you send it in the `Authorization: Bearer <token>` header on each request. The OpenAPI document describes the scheme as an HTTP bearer token in JWT format (a JWT is a signed, compact string token).

Pass the token (or a function that returns it) to the client:

```ts
import { createClient } from "@orchid/apisguru-apis-1password.local-connect-1.5.7-openapi";

const client = createClient({
  baseUrl: "http://localhost:8080",
  token: process.env.OP_CONNECT_TOKEN, // your Connect token, never hard-code it
});
```

Reading the token from an environment variable, as above, keeps the secret out of your source code.

## Quick start

```ts
const vaults = await client.getVaults();
const vault = await client.getVaultById(vaults[0].id);
const items = await client.getVaultItems(vault.id);

const item = await client.getVaultItemById(vault.id, items[0].id);
const files = await client.getItemFiles(vault.id, item.id);
```

Vault, item and file identifiers are 26-character UUIDs (a UUID is a unique identifier string) in this API.

## Every endpoint

The SDK covers all 15 operations in the OpenAPI document. The same list is exported as `SDK_ENDPOINTS`.

| Method | Path | Operation | SDK method | MCP tool |
| --- | --- | --- | --- | --- |
| GET | `/activity` | `GetApiActivity` | `getApiActivity` | `get_api_activity` |
| GET | `/health` | `GetServerHealth` | `getServerHealth` | `get_server_health` |
| GET | `/heartbeat` | `GetHeartbeat` | `getHeartbeat` | `get_heartbeat` |
| GET | `/metrics` | `GetPrometheusMetrics` | `getPrometheusMetrics` | `get_prometheus_metrics` |
| GET | `/vaults` | `GetVaults` | `getVaults` | `get_vaults` |
| GET | `/vaults/{vaultUuid}` | `GetVaultById` | `getVaultById` | `get_vault_by_id` |
| GET | `/vaults/{vaultUuid}/items` | `GetVaultItems` | `getVaultItems` | `get_vault_items` |
| POST | `/vaults/{vaultUuid}/items` | `CreateVaultItem` | `createVaultItem` | `create_vault_item` |
| GET | `/vaults/{vaultUuid}/items/{itemUuid}` | `GetVaultItemById` | `getVaultItemById` | `get_vault_item_by_id` |
| PUT | `/vaults/{vaultUuid}/items/{itemUuid}` | `UpdateVaultItem` | `updateVaultItem` | `update_vault_item` |
| PATCH | `/vaults/{vaultUuid}/items/{itemUuid}` | `PatchVaultItem` | `patchVaultItem` | `patch_vault_item` |
| DELETE | `/vaults/{vaultUuid}/items/{itemUuid}` | `DeleteVaultItem` | `deleteVaultItem` | `delete_vault_item` |
| GET | `/vaults/{vaultUuid}/items/{itemUuid}/files` | `GetItemFiles` | `getItemFiles` | `get_item_files` |
| GET | `/vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}` | `GetDetailsOfFileById` | `getDetailsOfFileById` | `get_details_of_file_by_id` |
| GET | `/vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}/content` | `DownloadFileByID` | `downloadFileById` | `download_file_by_id` |

### A few notes on individual calls

- `getApiActivity` takes optional `limit` (default 50) and `offset` (default 0) to page through the request log.
- `getVaults` and `getVaultItems` accept a `filter` using the SCIM equality syntax, for example `name eq "Some Vault Name"`.
- `patchVaultItem` applies an RFC6902 JSON Patch (a list of `add`, `remove` and `replace` operations) to an item or one of its fields.
- `downloadFileById` returns the raw bytes together with the response status and headers, in a `RawResponse` object.

## The MCP server

`MCP_TOOLS` holds one tool per endpoint. Each tool has a name, a description written in plain words, a strict Zod schema for its input, and a handler that calls the SDK.
`createMcpServer(client)` gives you a server object with `tools` and `callTool(name, args)`.

```ts
import { createMcpServer } from "@orchid/apisguru-apis-1password.local-connect-1.5.7-openapi";

const server = createMcpServer(client);
const vaults = await server.callTool("get_vaults", {});
```

## Behaviour you get for free

- **Retries** on status codes 429 (too many requests), 502, 503 and 504, with a short wait between attempts. The default is 2 retries.
- **`Retry-After` support**: when the server says how long to wait, the client honours it (capped at 2 seconds).
- **Timeouts**: each request is aborted after 15 seconds by default; set `timeoutMs` to change it.
- **Errors** are thrown as `ApiError`, which carries the HTTP `status` and the parsed response `body`.
- **Safe URLs**: path values containing `/`, `\` or `..` are rejected, and the resolved URL must stay on the configured origin.

## Package layout

- `src/client.ts` — the SDK client and `SDK_ENDPOINTS`
- `src/mcp.ts` — the MCP tools and server
- `src/types.ts` — TypeScript types for the API objects (`Vault`, `FullItem`, `File`, `Patch` and others)
- `src/index.ts` — re-exports everything
- `test/sdk.test.ts` — tests run with `bun test`

## Running the tests

```sh
bun test
```

## Where this comes from

The package is generated from the OpenAPI 3.0.2 document `specs/valid/apisguru-apis-1password.local-connect-1.5.7-openapi.json`, published by 1Password (provider `1password.local`, service `connect`). Support contacts in that document: `support@1password.com`, <https://support.1password.com/>.
