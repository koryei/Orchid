# apisguru-apis-azure.com-network-vmssnetworkinterface-2016-12-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Microsoft Azure
Network management API (virtual machine scale set network interfaces, 2016-12-01).

Source spec: `specs/valid/apisguru-apis-azure.com-network-vmssnetworkinterface-2016-12-01-swagger.json`

## Layout

- `src/client.ts` — zero-dependency SDK built on `fetch`/`URL`/`Headers`/`AbortController`,
  exporting `SDK_ENDPOINTS` with 100% of the OpenAPI `(METHOD, path)` operations.
- `src/mcp.ts` — semantic MCP server exporting `MCP_TOOLS` with strict Zod input
  schemas and executable handlers wired to the SDK client.
- `src/index.ts` — public re-exports.
- `test/sdk.test.ts` — mock HTTP, retry/backoff, red-team and MCP handler tests (`bun:test`).

## Commands

```sh
bun test
tsc --noEmit
```

**Operations:** 3
