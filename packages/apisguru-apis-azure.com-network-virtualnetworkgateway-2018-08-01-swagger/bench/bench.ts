import { SDK_ENDPOINTS, VirtualNetworkGatewayClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Deterministic micro-benchmark: real SDK method dispatch and real MCP tool
 * dispatch against an in-memory fetch, so no network is involved.
 */

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";

const ITERATIONS = 10_000;

const body = '{"value":[{"name":"vpngw"}],"nextLink":null}';

const fetchImpl: FetchLike = async () =>
  new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });

type Dispatch = (args: unknown[]) => Promise<unknown>;

const client = new VirtualNetworkGatewayClient({ fetch: fetchImpl, token: "bench-token" });
const server = createMcpServer(client);

const dispatchTable: Dispatch[] = SDK_ENDPOINTS.map((endpoint) => {
  const slots = endpoint.path.split("{").length - 1;
  const method = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[
    endpoint.operationId
  ];
  const args: unknown[] = [];
  for (let index = 0; index < slots; index += 1) {
    args.push(`p${index}`);
  }
  args.push("q", {});
  return () => method.apply(client, args) as Promise<unknown>;
});

const mcpInput = { subscriptionId: SUB, resourceGroupName: RG };
const mcpDispatch: Dispatch = () => server.callTool("gateways_list", mcpInput);

async function run(iterations: number): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    const slice = dispatchTable[index % dispatchTable.length];
    if (index % 2 === 0 && slice) {
      await slice([]);
    } else {
      await mcpDispatch([]);
    }
  }
  return performance.now() - started;
}

const warmup = 500;
await run(warmup);

const iterations = ITERATIONS;
const elapsedMs = await run(iterations);
const perSecond = elapsedMs > 0 ? (iterations * 1000) / elapsedMs : iterations * 1000;
const opsPerSec = Math.round(perSecond);

console.log(JSON.stringify({ opsPerSec, iterations }));
