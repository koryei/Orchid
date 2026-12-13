---
title: "Use a package"
description: "Install what Orchid needs, pick a package, call its API with the SDK client and start its MCP server."
---

Every package under `packages/<slug>/` gives you two ways to call the same web API: a TypeScript SDK and an MCP server (Model Context Protocol, a small tool interface that lets AI assistants call the API). This page walks through one real package, `apisguru-apis-klarna.com-openai-v0-openapi`, which wraps a single operation, `GET /public/openai/v0/products`.

## Install what you need

You need Node.js with npm, and Bun for the test runner. From the repository root:

```bash
npm install
```

That installs the workspace dependencies: `zod`, TypeScript, esbuild and `@types/bun`.

## Pick a package

Packages live under `packages/<slug>/`, where the slug comes from the API's name, host and version. Every package has the same shape:

- `src/client.ts` — the SDK, with its endpoint table in `SDK_ENDPOINTS`.
- `src/mcp.ts` — the MCP server, with its tool table in `MCP_TOOLS`.
- `src/index.ts` — re-exports both.
- `test/` — the test suite.
- `package.json`, `README.md` and `SKILL.md` (a short guide for AI assistants).

The example package is small and complete: its OpenAPI document declares one operation, its base URL is `https://www.klarna.com/us/shopping`, and it declares no authentication. To find another API, look in the [package catalog](../CATALOG.md).

## Call the API with the SDK client

`src/client.ts` exports an `OrchidClient` class and a `createClient` factory. Here is the package's own documented example, with the query filled in:

```ts
import { createClient } from "@orchid/apisguru-apis-klarna.com-openai-v0-openapi";

const client = createClient();
const { products } = await client.products({ q: "sunglasses", size: 3 });
```

Things worth knowing, all taken from the code:

- `q` is required and must be a non-empty string. The client checks it and throws before sending any request.
- `size` and `budget` are optional query parameters.
- The constructor accepts `baseUrl`, `headers`, `timeoutMs` (default 15,000), `maxRetries` (default 2), `baseDelayMs` and `fetch`. The base URL defaults to the server in the OpenAPI document.
- 429, 502, 503 and 504 responses are retried, honouring a `Retry-After` header when one is present.
- A non-2xx response throws an `ApiError` that carries `status` and `body`.

`SDK_ENDPOINTS` lists every operation the client covers, so you can check it against the API description:

```ts
import { SDK_ENDPOINTS } from "@orchid/apisguru-apis-klarna.com-openai-v0-openapi";

console.log(SDK_ENDPOINTS);
// [{ method: "GET", path: "/public/openai/v0/products", operationId: "productsUsingGET" }]
```

## Start the MCP server

`src/mcp.ts` turns the same operations into MCP tools. Each tool has a name, a description, its method and path, a strict Zod input schema and a handler that calls the SDK. Build a server around a client and call it:

```ts
import { OrchidClient, createMcpServer } from "@orchid/apisguru-apis-klarna.com-openai-v0-openapi";

const server = createMcpServer(new OrchidClient());

const tools = server.listTools();          // name, description and input schema of each tool
const result = await server.callTool("search_products", { q: "sunglasses", size: 1 });
console.log(result.content[0]?.text);
```

The example package's only tool is `search_products`, bound to `GET /public/openai/v0/products`. Its schema is strict: unknown keys are rejected, and `q` is required. A tool error comes back as a result with `isError: true` instead of a thrown exception.

The module also exports ready-made instances: `MCP_TOOLS` (the tool catalogue) and `MCP_SERVER` (a default server). Use `createMcpTools(client)` or `createMcpServer(client)` when you want your own client configuration.

## Check your work

From inside the package folder:

```bash
bun test
```

From the repository root, type-check the package with the strict settings:

```bash
tsc --noEmit -p packages/apisguru-apis-klarna.com-openai-v0-openapi/tsconfig.json
```

## What to keep in mind

The code in this repository was written by AI agents and checked by machines; it was not all reviewed by a person. The tests use stand-ins for the network and never call the real service, so a passing package is not proof that the real API behaves as expected. Read the code before you rely on it, and do not use it in production without your own review. [The experiment note](EXPERIMENT.md) explains what the numbers mean, and [AGENTS.md](../AGENTS.md) has more for AI coding agents.
