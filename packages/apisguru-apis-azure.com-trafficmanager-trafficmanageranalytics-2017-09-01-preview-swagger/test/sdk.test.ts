import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type HeatMapModel,
  type TrafficManagerUserMetricsKeyModel,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUBSCRIPTION = "e68d4145-c9ae-4667-925d-c51c8d88ad73";

const METRICS_KEY: TrafficManagerUserMetricsKeyModel = {
  id: "/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
  key: "9ea056eb38f145a0891b5d5dc15e9aa2",
  name: "default",
  type: "Microsoft.Network/trafficManagerUserMetricsKeys",
};

const HEAT_MAP: HeatMapModel = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg/providers/Microsoft.Network/trafficManagerProfiles/profile/heatMaps/default`,
  name: "default",
  type: "Microsoft.Network/trafficManagerProfiles/heatMaps/latencyVolumeByLocation",
  properties: {
    startTime: "2017-08-15T12:00:00Z",
    endTime: "2017-08-22T12:50:00Z",
    endpoints: [{ endpointId: 1, resourceId: "/endpoints/one" }],
    trafficFlows: [
      {
        latitude: 99.99,
        longitude: 0,
        sourceIp: "1.1.1.1",
        queryExperiences: [{ endpointId: 1, latency: 99.222, queryCount: 1_000_000 }],
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("user metrics GET sends api-version, bearer token and subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS_KEY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.trafficManagerUserMetricsKeysGet({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(METRICS_KEY);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/trafficManagerUserMetricsKeys`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-09-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("user metrics PUT honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS_KEY));
    const client = createClient({ fetch });
    const result = await client.trafficManagerUserMetricsKeysCreateOrUpdate({
      subscriptionId: SUBSCRIPTION,
      apiVersion: "2020-01-01",
    });
    expect(result.key).toBe(METRICS_KEY.key);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("user metrics DELETE tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.trafficManagerUserMetricsKeysDelete({ subscriptionId: SUBSCRIPTION });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("heatMapGet encodes path segments and serialises viewport pairs", async () => {
    const { fetch, calls } = mockFetch(() => json(HEAT_MAP));
    const client = new OrchidClient({ fetch });
    const result = await client.heatMapGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "my rg",
      profileName: "profile/one",
      heatMapType: "default",
      topLeft: [10, 50.001],
      botRight: [-50.001, 80],
    });
    expect(result).toEqual(HEAT_MAP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/my%20rg/providers/Microsoft.Network/trafficmanagerprofiles/profile%2Fone/heatMaps/default`
    );
    expect(url.searchParams.get("topLeft")).toBe("10,50.001");
    expect(url.searchParams.get("botRight")).toBe("-50.001,80");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(HEAT_MAP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.heatMapGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      profileName: "profile",
      heatMapType: "default",
    });
    expect(result).toEqual(HEAT_MAP);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed CloudError body", async () => {
    const errorBody = { error: { code: "NotFound", message: "missing" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .trafficManagerUserMetricsKeysGet({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.trafficManagerUserMetricsKeysGet({ subscriptionId: SUBSCRIPTION })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ maxRetries: 0 });
    expect(() =>
      client.heatMapGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "",
        profileName: "p",
        heatMapType: "default",
      })
    ).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.trafficManagerUserMetricsKeysGet({ subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection in the bearer token", async () => {
    const { fetch } = mockFetch(() => json(METRICS_KEY));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: "a\r\nX-Evil: 1" });
    await expect(
      client.trafficManagerUserMetricsKeysGet({ subscriptionId: SUBSCRIPTION })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("heat_map_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(HEAT_MAP));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "heat_map_get");
    if (!tool) {
      throw new Error("heat_map_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      profileName: "profile",
      heatMapType: "default",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HEAT_MAP));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("traffic_manager_user_metrics_keys_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("traffic_manager_user_metrics_keys_get", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rejects an unknown heatMapType and unknown tools", async () => {
    const { fetch } = mockFetch(() => json(HEAT_MAP));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("heat_map_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg",
      profileName: "profile",
      heatMapType: "latency",
    });
    expect(bad.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("delete handler serialises the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "traffic_manager_user_metrics_keys_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
