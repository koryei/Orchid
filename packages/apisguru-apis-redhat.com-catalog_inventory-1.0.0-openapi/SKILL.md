---
name: apisguru-apis-redhat-com-catalog-inventory-1-0-0-openapi
description: Call the Red Hat Catalog Inventory API (version 1.0.0, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package @orchid/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi. Use when a task mentions Catalog Inventory, Red Hat sources, service offerings, service plans, service inventories or catalog tasks, or operations such as postGraphQL, listSources or orderServiceOffering.
---

# Catalog Inventory

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about the Red Hat Catalog Inventory API: reading
or changing the catalog of provisionable things that Red Hat automation manages
(sources, service offerings, service plans, inventories, instances, credentials
and tasks).

Concrete requests that should trigger it:

- "List the sources in Catalog Inventory." / "Show source 42." / "Refresh source 42."
- "Which service offerings exist, and what plans does offering 7 have?"
- "Order service offering 7 with plan 9." / "Compute the inventory tags for offering 7."
- "Tag inventory 3 with /a=b." / "Remove those tags again."
- "What tasks are queued for source 42?" / "Mark task `<uuid>` as completed."
- "Run this GraphQL query against the catalog inventory graph."
- "Give me MCP tools for Catalog Inventory" / "Call Catalog Inventory from an AI assistant."

Do not use it for unrelated Red Hat APIs, and do not use it when the task needs
no network call at all.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloud.redhat.com/api/catalog-inventory/v1.0` by default. Pass `baseUrl` to point the client elsewhere.
4. Authentication: HTTP Basic (`UserSecurity`). Send it through the `headers` option, for example `headers: { Authorization: "Basic ..." }`.
5. Ids: resource ids must be numeric strings; task ids must be UUIDs. Both are checked before any request is sent.

Minimal call:

```ts
import { createClient } from "@orchid/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi";

const client = createClient({ headers: { Authorization: "Basic ..." } });
const sources = await client.listSources({ limit: 10 });
```

## Operations

All 38 operations are in `SDK_ENDPOINTS` and `MCP_TOOLS`; the full table is in
[`README.md`](README.md). The main groups:

- `postGraphQL` (`POST /graphql`) and `getDocumentation` (`GET /openapi.json`).
- Sources: `listSources`, `showSource`, `refreshSource`, `incrementalRefreshSource`, and the per-source lists (`listSourceTasks`, `listSourceServiceOfferings`, `listSourceServicePlans`, `listSourceServiceInstances`, `listSourceServiceInventories`, `listSourceServiceOfferingNodes`).
- Service offerings: `listServiceOfferings`, `showServiceOffering`, `orderServiceOffering`, `appliedInventoriesTagsForServiceOffering`, and the per-offering lists for instances, offering nodes and plans.
- Service plans, offering nodes, inventories, instances and credentials: a `list` and a `show` operation each.
- Inventories and tags: `tagServiceInventory`, `untagServiceInventory`, `listServiceInventoryTags`, `listTags`.
- Tasks: `listTasks`, `showTask`, `updateTask`.

## Verify

Run `bun test` inside `packages/apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi/`.
