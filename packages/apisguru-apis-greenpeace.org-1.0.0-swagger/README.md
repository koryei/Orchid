# @orchid/apisguru-apis-greenpeace.org-1.0.0-swagger

Zero-dependency TypeScript SDK and semantic MCP server for the Greenpeace Greenwire Public API
(`https://greenwire.greenpeace.org/api/public`).

## SDK

```ts
import { OrchidClient, SDK_ENDPOINTS } from "@orchid/apisguru-apis-greenpeace.org-1.0.0-swagger";

const client = new OrchidClient();
const groups = await client.getGroups({ domain: "netherlands", limit: "10" });
const event = await client.getEvent("de305d54-75b4-431b-adb2-eb6b9e546014");
```

The client uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) and has zero
runtime dependencies.

## MCP

`MCP_TOOLS` exposes one tool per OpenAPI operation with strict Zod input schemas and executable
handlers wired to the SDK client:

| Tool | Operation |
| --- | --- |
| `get_events` | `GET /events` |
| `get_event` | `GET /events/{UUID}` |
| `get_groups` | `GET /groups` |
| `get_group` | `GET /groups/{UUID}` |
| `get_volunteers` | `GET /volunteers` |
| `get_volunteer` | `GET /volunteers/{UUID}` |
