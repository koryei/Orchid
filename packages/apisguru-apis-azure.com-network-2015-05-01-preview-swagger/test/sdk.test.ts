import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  NetworkClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
  fillPath,
  type McpTool,
} from "../src/index";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly body: string;
}

const EXPECTED_ENDPOINTS = 87;
const requests: RecordedRequest[] = [];
const hits = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(req) {
      const url = new URL(req.url);
      return (async (): Promise<Response> => {
        const body = await req.text();
        requests.push({
          method: req.method,
          path: url.pathname,
          query: Object.fromEntries(url.searchParams.entries()),
          body,
        });
        const hit = (hits.get(url.pathname) ?? 0) + 1;
        hits.set(url.pathname, hit);

        if (url.pathname.includes("/retry-me/")) {
          if (hit === 1) {
            return new Response(JSON.stringify({ message: "slow down" }), {
              status: 429,
              headers: { "Retry-After": "0", "Content-Type": "application/json" },
            });
          }
          return Response.json({ ok: true });
        }
        if (url.pathname.endsWith("/broken-json")) {
          return new Response("{not-json", { status: 200 });
        }
        if (url.pathname.endsWith("/missing")) {
          return new Response(JSON.stringify({ error: "not found" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (req.method === "DELETE") {
          return new Response(null, { status: 204 });
        }
        return Response.json({ echoed: { method: req.method, path: url.pathname } });
      })();
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): NetworkClient {
  return new NetworkClient({ baseUrl, token: "test-token", maxRetries: 2, baseDelayMs: 1 });
}

function reset(): void {
  requests.length = 0;
  hits.clear();
}

function toolFor(tools: readonly McpTool[], operationId: string): McpTool {
  const found = tools.find((tool) => tool.operationId === operationId);
  if (!found) {
    throw new Error(`missing tool for ${operationId}`);
  }
  return found;
}

describe("SDK manifest", () => {
  test("SDK_ENDPOINTS covers every unique operation of the spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(EXPECTED_ENDPOINTS);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(EXPECTED_ENDPOINTS);
  });

  test("MCP_TOOLS exposes one tool per endpoint with a real Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("generated schemas require every path parameter of the template", () => {
    for (const tool of MCP_TOOLS) {
      const missing = tool.inputSchema.safeParse({});
      expect(missing.success).toBe(false);
    }
  });
});

describe("generic transport", () => {
  test("GET builds the path, query string and auth header", async () => {
    reset();
    const client = makeClient();
    const result = await client.call("NetworkSecurityGroups_ListAll", {
      pathParams: { subscriptionId: "sub-123" },
    });
    expect(result).toEqual({
      echoed: {
        method: "GET",
        path: "/subscriptions/sub-123/providers/Microsoft.Network/networkSecurityGroups",
      },
    });
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.query["api-version"]).toBe("2015-05-01-preview");
  });

  test("PUT sends a JSON body and fills every path segment", async () => {
    reset();
    const client = makeClient();
    await client.call("Subnets_CreateOrUpdate", {
      pathParams: {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        virtualNetworkName: "vnet",
        subnetName: "s1",
      },
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.path).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualnetworks/vnet/subnets/s1"
    );
    expect(JSON.parse(request?.body ?? "{}")).toEqual({
      properties: { addressPrefix: "10.0.0.0/24" },
    });
    expect(request?.query["api-version"]).toBe("2015-05-01-preview");
  });

  test("DELETE tolerates an empty 204 response", async () => {
    reset();
    const client = makeClient();
    const result = await client.call("LoadBalancers_Delete", {
      pathParams: { subscriptionId: "s", resourceGroupName: "rg", loadBalancerName: "lb" },
    });
    expect(result).toBeUndefined();
    expect(requests[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses using the Retry-After header", async () => {
    reset();
    const client = makeClient();
    const result = await client.call<{ ok: boolean }>("Usages_List", {
      pathParams: { subscriptionId: "s", location: "retry-me" },
    });
    expect(result).toEqual({ ok: true });
    expect(requests.length).toBe(2);
  });

  test("throws ApiError on a non-retryable status", async () => {
    reset();
    const client = makeClient();
    await expect(
      client.call("ApplicationGateways_Get", {
        pathParams: {
          subscriptionId: "s",
          resourceGroupName: "rg",
          applicationGatewayName: "missing",
        },
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(requests.length).toBe(1);
  });

  test("throws ApiError for malformed JSON on a 2xx response", async () => {
    reset();
    const client = makeClient();
    await expect(
      client.call("VirtualNetworks_Get", {
        pathParams: {
          subscriptionId: "s",
          resourceGroupName: "rg",
          virtualNetworkName: "broken-json",
        },
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a missing path parameter and a traversal segment", async () => {
    reset();
    const client = makeClient();
    await expect(client.call("ApplicationGateways_Get", { pathParams: {} })).rejects.toThrow(
      "Missing path parameter"
    );
    expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: ".." })).toThrow(
      "Path traversal segment rejected"
    );
    expect(requests.length).toBe(0);
  });

  test("every operation is also callable through the operations map", async () => {
    reset();
    const client = makeClient();
    const fn = client.operations["CheckDnsNameAvailability"];
    expect(typeof fn).toBe("function");
    await fn?.({
      pathParams: { subscriptionId: "s", location: "westus" },
      query: { domainNameLabel: "abc" },
    });
    expect(requests[0]?.query["domainNameLabel"]).toBe("abc");
    expect(requests[0]?.path).toBe(
      "/subscriptions/s/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
  });

  test("an unknown operation id is rejected", () => {
    const client = makeClient();
    expect(() => client.endpoint("Does_Not_Exist")).toThrow("Unknown operation id");
  });
});

describe("MCP tool handlers", () => {
  test("a tool with path parameters reaches the matching endpoint", async () => {
    reset();
    const tools = createMcpTools(makeClient());
    const tool = toolFor(tools, "VirtualNetworks_Get");
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkName: "vnet",
    });
    expect(parsed.success).toBe(true);
    const result = await tool.handler(parsed.success ? parsed.data : {});
    expect(result.isError).toBeUndefined();
    const payload: unknown = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload).toEqual({
      echoed: {
        method: "GET",
        path: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/virtualnetworks/vnet",
      },
    });
  });

  test("a schema rejects input missing a required path parameter", async () => {
    const tools = createMcpTools(makeClient());
    const tool = toolFor(tools, "SecurityRules_Get");
    const parsed = tool.inputSchema.safeParse({ subscriptionId: "s" });
    expect(parsed.success).toBe(false);
    const result = await tool.handler({ subscriptionId: "s" });
    expect(result.isError).toBe(true);
  });

  test("the MCP server dispatches known tools and reports unknown ones", async () => {
    reset();
    const server = createMcpServer(makeClient());
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
    const result = await server.callTool("route_tables_list", {
      subscriptionId: "s",
      resourceGroupName: "rg",
    });
    expect(result.isError).toBeUndefined();
    expect(requests[0]?.path).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/routeTables"
    );
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("a POST tool forwards its optional JSON body", async () => {
    reset();
    const tools = createMcpTools(makeClient());
    const tool = toolFor(tools, "VirtualNetworkGateways_Reset");
    const result = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkGatewayName: "gw",
      body: { properties: { enableBgp: true } },
    });
    expect(result.isError).toBeUndefined();
    expect(requests[0]?.method).toBe("POST");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({ properties: { enableBgp: true } });
  });
});
