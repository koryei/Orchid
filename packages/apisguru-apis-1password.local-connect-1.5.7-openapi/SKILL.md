---
name: 1password-connect
description: Use the 1Password Connect SDK and MCP tools to read and change vaults, items and files on a self-hosted Connect server.
---

# Skill: working with 1Password Connect

This skill helps you (an AI assistant) use the 1Password Connect package in this repository:
`@orchid/apisguru-apis-1password.local-connect-1.5.7-openapi`.
It wraps the 1Password Connect API, version 1.5.7, as a TypeScript SDK plus a set of MCP tools.

## When to use it

Use it when someone asks you to:

- list the vaults or items a Connect token can see;
- read one item or one file from a vault;
- create, update, patch or delete an item;
- check whether a Connect server is healthy;
- look at recent API activity or Prometheus metrics.

## Words to know

- **Vault** — an encrypted container of secrets.
- **Item** — one entry in a vault, such as a login or an API key.
- **File** — an attachment on an item.
- **Bearer token** — the Connect credential sent in the `Authorization` header of every request.
- **UUID** — a unique identifier string; Connect uses 26-character ones.
- **MCP** — Model Context Protocol, a standard way to describe callable tools to an assistant.
- **JSON Patch (RFC6902)** — a list of `add`, `remove` and `replace` operations applied to a document.

## Setup

```ts
import { createClient, createMcpServer } from "@orchid/apisguru-apis-1password.local-connect-1.5.7-openapi";

const client = createClient({
  baseUrl: process.env.OP_CONNECT_URL ?? "http://localhost:8080",
  token: process.env.OP_CONNECT_TOKEN,
});
const server = createMcpServer(client);
```

Never write a token into a file or a chat message. Read it from the environment.

## Tool catalogue

There are 15 tools, one per OpenAPI operation.

| Tool | What it does |
| --- | --- |
| `get_api_activity` | List API requests made to the server (paging with `limit` and `offset`). |
| `get_server_health` | Show the server state and each dependency's state. |
| `get_heartbeat` | Ping the server for liveness. |
| `get_prometheus_metrics` | Return the Prometheus metrics text. |
| `get_vaults` | List vaults, optionally filtered with `filter`. |
| `get_vault_by_id` | Show one vault's details. |
| `get_vault_items` | List the items in a vault. |
| `create_vault_item` | Create an item in a vault. |
| `get_vault_item_by_id` | Show one item in full. |
| `update_vault_item` | Replace an item. |
| `patch_vault_item` | Apply a JSON Patch to an item or one of its fields. |
| `delete_vault_item` | Delete an item. |
| `get_item_files` | List the files on an item. |
| `get_details_of_file_by_id` | Show one file's metadata. |
| `download_file_by_id` | Download a file's content. |

## Suggested order of steps

1. Call `get_server_health` or `get_heartbeat` to confirm the server answers.
2. Call `get_vaults` to find the vault id you need.
3. Call `get_vault_items` with that id, then `get_vault_item_by_id` for the full item.
4. Only then make a change: `create_vault_item`, `update_vault_item`, `patch_vault_item` or `delete_vault_item`.
5. For attachments, use `get_item_files`, then `get_details_of_file_by_id`, then `download_file_by_id`.

## Rules of thumb

- Deleting and replacing are hard to undo. Confirm with the person first.
- Prefer `patch_vault_item` for small edits; it changes only the paths you name.
- Inputs are checked by strict Zod schemas, so unknown fields are rejected. Send only the fields a tool documents.
- Errors arrive as `ApiError` with a `status` and a parsed `body`. A 401 means the token is wrong or missing; 403 means the vault is outside the token's scope; 404 means the vault, item or file does not exist.
- Requests retry on 429, 502, 503 and 504, and time out after 15 seconds unless configured otherwise.

## Checking your work

Run the package tests from the package folder:

```sh
bun test
```

## Source

Generated from the OpenAPI 3.0.2 document `specs/valid/apisguru-apis-1password.local-connect-1.5.7-openapi.json`, published by 1Password.
