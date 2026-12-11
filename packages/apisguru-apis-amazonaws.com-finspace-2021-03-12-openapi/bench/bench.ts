import { FinSpaceClient, SDK_ENDPOINTS } from "../src/client";
import { findTool, type McpTool } from "../src/mcp";
import { splitTemplate } from "../src/url";

/** Total dispatches; the benchmark contract requires at least 10000. */
const ITERATIONS = 20_000;

const BASE = "https://finspace.us-east-1.amazonaws.com";

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** In-memory transport: no sockets, no timers, deterministic latency. */
const fetchImpl = (async (input: string | URL | Request): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (url.includes("connectionString")) {
    return json({ signedConnectionString: ":qdb.west:5000:user:pw" });
  }
  if (url.includes("/tags/")) {
    return json({ tags: { team: "data" } });
  }
  if (url.includes("/nodes")) {
    return json({ nodes: [] });
  }
  if (url.includes("/environment")) {
    return json({ environments: [], environment: { environmentId: "env1" } });
  }
  return json({ databases: [], kxDatabases: [], kxEnvironments: [], environments: [] });
}) as unknown as typeof globalThis.fetch;

const client = new FinSpaceClient({ fetch: fetchImpl, maxRetries: 0 });

function clientMethods(): Record<string, (input: Record<string, unknown>) => Promise<unknown>> {
  return client as unknown as Record<string, (input: Record<string, unknown>) => Promise<unknown>>;
}

const PATH_PARAMS: Record<string, string> = {
  environmentId: "env1",
  databaseName: "mydb",
  clusterName: "cl1",
  userName: "u1",
  changesetId: "cs1",
  resourceArn: "arn:aws:finspace:us-east-1:1:environment/e",
};

interface Dispatch {
  readonly run: () => Promise<unknown>;
}

/** One SDK dispatch per endpoint row, with path and fragment parameters filled. */
const sdkDispatches: Dispatch[] = SDK_ENDPOINTS.map((endpoint) => {
  const parts = splitTemplate(endpoint.path);
  const input: Record<string, unknown> = {};
  for (const match of parts.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    input[key] = PATH_PARAMS[key] ?? "value";
  }
  for (const key of parts.fragmentKeys) {
    input[key] = key === "tagKeys" ? ["a", "b"] : "value";
  }
  const method = endpoint.operationId.replace(/^./, (char) => char.toLowerCase());
  return {
    run: async (): Promise<unknown> => {
      const target = clientMethods()[method];
      return target === undefined ? undefined : target.call(client, input);
    },
  };
});

/** A handful of MCP tools with schema-valid inputs, cycled during the run. */
const MCP_CASES: Array<{ tool: McpTool; input: Record<string, unknown> }> = [
  { name: "GetEnvironment", input: { environmentId: "env1" } },
  { name: "ListEnvironments", input: { maxResults: 10 } },
  { name: "ListKxEnvironments", input: { maxResults: 5 } },
  { name: "GetKxEnvironment", input: { environmentId: "env1" } },
  { name: "ListKxDatabases", input: { environmentId: "env1" } },
  { name: "DeleteEnvironment", input: { environmentId: "env1" } },
]
  .map((entry) => {
    const tool = findTool(entry.name);
    return tool === undefined ? null : { tool, input: entry.input };
  })
  .filter((entry): entry is { tool: McpTool; input: Record<string, unknown> } => entry !== null);

const mcpDispatches: Dispatch[] = MCP_CASES.map((entry) => ({
  run: async (): Promise<unknown> => entry.tool.handler(entry.input, client),
}));

const dispatches: Dispatch[] = [...sdkDispatches, ...mcpDispatches];

if (dispatches.length === 0) {
  throw new Error("benchmark has no dispatches to run");
}

async function main(): Promise<void> {
  // Warm up so the first measurement is not dominated by module jitting.
  for (const dispatch of dispatches) {
    await dispatch.run();
  }

  const started = Bun.nanoseconds();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const dispatch = dispatches[i % dispatches.length];
    if (dispatch === undefined) {
      throw new Error("dispatch table is empty");
    }
    await dispatch.run();
  }
  const elapsedNs = Bun.nanoseconds() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedNs) * 1e9);

  console.log(`bench: ${dispatches.length} dispatch shapes, base origin ${BASE}`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
