# apisguru-apis-googleapis.com-dfareporting-v3.5-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the Campaign Manager 360 API (v3.5).

## Layout

- `src/client.ts` - `OrchidClient`, `SDK_ENDPOINTS`, typed models, `ApiError`.
- `src/mcp.ts` - `MCP_TOOLS`, `MCP_SERVER`, `createMcpTools`, `createMcpServer`.
- `src/index.ts` - public re-exports.
- `test/sdk.test.ts` - mock HTTP, retry, abort, and MCP handler tests.

## Endpoints

| Method | Path | Operation |
| --- | --- | --- |
| POST | `/userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets` | `dfareporting.media.upload` |

## Usage

```ts
import { createClient } from "./src/index";

const client = createClient({ accessToken: process.env.GOOGLE_TOKEN });
const asset = await client.uploadCreativeAsset({
  profileId: "1234",
  advertiserId: "5678",
  body: new Uint8Array([1, 2, 3]),
});
```

## Checks

- `bun test`
- `tsc --noEmit`
- Gzipped SDK bundle stays under 15 KB.
