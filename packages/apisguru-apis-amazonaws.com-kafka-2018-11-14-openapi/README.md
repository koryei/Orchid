# apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi

Zero-dependency TypeScript SDK and semantic MCP server for **Amazon Managed
Streaming for Apache Kafka** (API version `2018-11-14`), generated from
`specs/valid/apisguru-apis-amazonaws.com-kafka-2018-11-14-openapi.json`.

## Layout

| File | Purpose |
| --- | --- |
| `src/client.ts` | `KafkaClient` built on `fetch`/`URL`/`Headers`/`AbortController`, plus `SDK_ENDPOINTS` (47 operations). |
| `src/mcp.ts` | `MCP_TOOLS`: one Zod-validated MCP tool per operation, each with an executable handler. |
| `src/index.ts` | Re-exports of the client and MCP server. |
| `test/sdk.test.ts` | Mock-HTTP tests for the SDK methods, MCP handlers and parity tables. |

## Usage

```ts
import { KafkaClient } from "./src/client";

const client = new KafkaClient({ region: "eu-west-1" });
const { ClusterInfo } = await client.describeCluster(clusterArn);
```

Every method accepts an optional `RequestOptions` bag for extra headers and an
`AbortSignal`. Retries (429/500/502/503/504) honour `Retry-After`, and failures
surface as `KafkaApiError` carrying `status`, `body` and `code`.

## Endpoint parity

`SDK_ENDPOINTS` and `MCP_TOOLS` both enumerate the identical
`(method, path)` set taken from the OpenAPI document, including the
`/v1/tags/{resourceArn}#tagKeys` path fragment used by `UntagResource`.
