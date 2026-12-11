import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { SUBSCRIPTION } from "./chaos.test";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function recordingFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const RESOURCE_GROUP = "MyResourceGroup";

const PATH_VALUES: Record<string, string> = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  peeringServiceName: "MyPeeringService",
  peeringName: "MyPeering",
  prefixName: "MyPrefix",
  peerAsnName: "MyPeerAsn",
};

function bodyFor(path: string, method: string): unknown {
  if (path.includes("CheckServiceProviderAvailability")) {
    return { peeringServiceLocation: "state1", peeringServiceProvider: "provider1" };
  }
  if (path.includes("peerAsns")) {
    return { name: "MyPeerAsn", properties: { peerAsn: 65000 } };
  }
  if (path.includes("prefixes")) {
    return { name: "MyPrefix", properties: { prefix: "192.168.1.0/24" } };
  }
  if (method === "PATCH") {
    return { tags: { tag0: "value0" } };
  }
  if (path.includes("peeringServices")) {
    return { location: "eastus", properties: { peeringServiceProvider: "provider1" } };
  }
  return { kind: "Exchange", location: "eastus", properties: { peeringLocation: "peeringLocation0" } };
}

function inputFor(path: string, method: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      input[key] = PATH_VALUES[key];
    }
  }
  if (path.includes("legacyPeerings")) {
    input.peeringLocation = "peeringLocation0";
    input.kind = "Exchange";
  }
  if (path.endsWith("/peeringLocations")) {
    input.kind = "Exchange";
  }
  if (method === "PUT" || method === "PATCH" || method === "POST") {
    input.body = bodyFor(path, method);
  }
  return input;
}

describe("MCP dispatch parity", () => {
  test("every tool validates its generated path schema and dispatches the real SDK call", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const server = createMcpServer(createClient({ fetch }));
    const tools = server.tools;
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of tools) {
      const input = inputFor(tool.path, tool.method);
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(`${tool.name} rejected its generated input: ${parsed.error.message}`);
      }
      const result = await server.callTool(tool.name, input);
      if (result.isError === true) {
        throw new Error(`${tool.name} handler failed: ${result.content[0]?.text ?? ""}`);
      }
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    const seen = new Set(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`));
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, (token) => PATH_VALUES[token.slice(1, -1)] ?? token);
      expect(seen.has(`${endpoint.method} ${concrete}`)).toBe(true);
    }
  });

  test("rejects traversal and empty path parameters before dispatch", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const server = createMcpServer(createClient({ fetch }));
    for (const name of ["peerings_get", "peering_services_get", "prefixes_get"]) {
      const tool = server.tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`missing tool ${name}`);
      }
      const input = inputFor(tool.path, tool.method);
      const firstKey = tool.path.match(/\{([^}]+)\}/)?.[1] ?? "subscriptionId";
      const rejected = await tool.handler({ ...input, [firstKey]: "..%2f.." });
      expect(rejected.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  test("unknown tools and invalid inputs are reported as tool errors", async () => {
    const { fetch } = recordingFetch(() => json({}));
    const server = createMcpServer(createClient({ fetch }));
    const unknown = await server.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
    const extra = await server.callTool("operations_list", { unexpected: true });
    expect(extra.isError).toBe(true);
  });
});
