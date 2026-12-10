import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TopologyClient,
  createClient,
  type FetchLike,
  type TopologyResource,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "centralus";
const RESOURCE_GROUP = "myservers";
const TOPOLOGY_NAME = "vnets";

const topologyResource: TopologyResource = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/topologies/${TOPOLOGY_NAME}`,
  location: "westus",
  name: TOPOLOGY_NAME,
  type: "Microsoft.Security/locations/topologies",
  properties: {
    calculatedDateTime: "2018-07-10T13:56:10.5755270Z",
    topologyResources: [
      {
        location: "westus",
        networkZones: "InternetFacing",
        recommendationsExist: false,
        resourceId: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/myvnet`,
        severity: "Healthy",
        topologyScore: 0,
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/topologies/{topologyResourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("TopologyClient", () => {
  test("listTopologies targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [topologyResource], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new TopologyClient({ fetch, token: "secret-token" });
    const result = await client.listTopologies(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/topologies`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listTopologiesByHomeRegion encodes the ASC location into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listTopologiesByHomeRegion(SUBSCRIPTION, LOCATION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/topologies`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("getTopology fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(topologyResource));
    const client = new TopologyClient({ fetch });
    const result = await client.getTopology(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, TOPOLOGY_NAME);
    expect(result).toEqual(topologyResource);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/topologies/${TOPOLOGY_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new TopologyClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTopologies(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new TopologyClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listTopologies(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and hostile URLs", async () => {
    const traversal = new TopologyClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getTopology(SUBSCRIPTION, RESOURCE_GROUP, "..", TOPOLOGY_NAME)
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(traversal.listTopologiesByHomeRegion(SUBSCRIPTION, "")).rejects.toThrow(
      "Missing path parameter: ascLocation"
    );

    const malformed = new TopologyClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listTopologies(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new TopologyClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new TopologyClient().buildUrl("//evil.test/steal")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
    expect(new TopologyClient().buildUrl("https://evil.test/steal").origin).toBe(
      "https://management.azure.com"
    );

    const headerInjection = new TopologyClient({
      headers: { "X-Tenant": "safe\r\nX-Injected: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(headerInjection.listTopologies(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts the request when the caller signal fires", async () => {
    const hanging = mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }) as unknown as Response
    );
    const client = new TopologyClient({ fetch: hanging.fetch, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listTopologies(SUBSCRIPTION, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("topology_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "vnets" }] }));
    const tools = createMcpTools(new TopologyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topology_list");
    if (!tool) {
      throw new Error("topology_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"vnets"}]}');
  });

  test("topology_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new TopologyClient({ fetch }));
    const invalid = await server.callTool("topology_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("topology_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      topologyResourceName: TOPOLOGY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("topology_list_by_home_region forwards params and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new TopologyClient({ fetch }));
    const result = await server.callTool("topology_list_by_home_region", {
      subscriptionId: SUBSCRIPTION,
      ascLocation: LOCATION,
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(`/locations/${LOCATION}/topologies`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
