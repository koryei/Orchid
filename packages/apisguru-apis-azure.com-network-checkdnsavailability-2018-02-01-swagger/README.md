# apisguru-apis-azure.com-network-checkdnsavailability-2018-02-01-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Azure Network
CheckDnsAvailability API (`CheckDnsNameAvailability`).

- `src/client.ts` - `OrchidClient` built on `fetch`/`URL`/`Headers`/`AbortController`, plus the `SDK_ENDPOINTS` manifest.
- `src/mcp.ts` - `MCP_TOOLS` with strict Zod input schemas and executable handlers.
- `test/sdk.test.ts` - mock HTTP, retry, abort and MCP handler coverage.

Operations: 1 (`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability`).

Base URL: `https://management.azure.com`; default `api-version`: `2018-02-01`.
