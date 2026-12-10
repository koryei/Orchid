import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrafficManagerClient,
  createClient,
  type Endpoint,
  type FetchLike,
  type Profile,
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
const RESOURCE_GROUP = "rg1";
const PROFILE = "profile1";
const ENDPOINT_TYPE = "ExternalEndpoints";
const ENDPOINT_NAME = "endpoint1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      "GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TrafficManagerClient", () => {
  test("listProfilesBySubscription targets the management host with api-version", async () => {
    const payload = { value: [{ name: PROFILE, location: "global" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new TrafficManagerClient({ fetch, token: "secret-token" });
    const result = await client.listProfilesBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/trafficmanagerprofiles`);
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getProfile fills path parameters and getHeatMap forwards topLeft/botRight", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PROFILE }));
    const client = createClient({ fetch });
    await client.getProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE);
    const profileUrl = new URL(calls[0]?.url ?? "");
    expect(profileUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/trafficmanagerprofiles/${PROFILE}`
    );

    await client.getHeatMap(SUBSCRIPTION, RESOURCE_GROUP, PROFILE, "default", {
      topLeft: [10, 50.001],
      botRight: [-50.001, 80],
    });
    const heatUrl = new URL(calls[1]?.url ?? "");
    expect(heatUrl.pathname.endsWith("/heatMaps/default")).toBe(true);
    expect(heatUrl.searchParams.get("topLeft")).toBe("10,50.001");
    expect(heatUrl.searchParams.get("botRight")).toBe("-50.001,80");
    expect(heatUrl.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("createOrUpdateProfile sends a JSON body and deleteProfile resolves on 200", async () => {
    const body: Profile = { location: "global", properties: { maxReturn: 2 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(body) : json({ boolean: true })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE, body);
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const deleted = await client.deleteProfile(SUBSCRIPTION, RESOURCE_GROUP, PROFILE);
    expect(deleted).toEqual({ boolean: true });
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("endpoint CRUD encodes every path segment", async () => {
    const endpoint: Endpoint = { name: ENDPOINT_NAME, properties: { priority: 1 } };
    const { fetch, calls } = mockFetch(() => json(endpoint));
    const client = createClient({ fetch });
    await client.getEndpoint(SUBSCRIPTION, RESOURCE_GROUP, PROFILE, ENDPOINT_TYPE, ENDPOINT_NAME);
    await client.createOrUpdateEndpoint(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      PROFILE,
      ENDPOINT_TYPE,
      ENDPOINT_NAME,
      endpoint
    );
    await client.updateEndpoint(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      PROFILE,
      ENDPOINT_TYPE,
      ENDPOINT_NAME,
      endpoint
    );
    const expectedPath = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/trafficmanagerprofiles/${PROFILE}/${ENDPOINT_TYPE}/${ENDPOINT_NAME}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new TrafficManagerClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProfilesBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new TrafficManagerClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listProfilesBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-HTTP base URLs", async () => {
    const traversal = new TrafficManagerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getProfile(SUBSCRIPTION, RESOURCE_GROUP, "..")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new TrafficManagerClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listProfilesBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new TrafficManagerClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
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

  test("profiles_list_by_resource_group handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: PROFILE }] }));
    const tools = createMcpTools(new TrafficManagerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "profiles_list_by_resource_group");
    if (!tool) {
      throw new Error("profiles_list_by_resource_group tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"profile1\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/trafficmanagerprofiles`
    );
  });

  test("profiles_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new TrafficManagerClient({ fetch }));
    const invalid = await server.callTool("profiles_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("profiles_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      profileName: PROFILE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("endpoints_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENDPOINT_NAME }));
    const server = createMcpServer(new TrafficManagerClient({ fetch }));
    const result = await server.callTool("endpoints_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      profileName: PROFILE,
      endpointType: ENDPOINT_TYPE,
      endpointName: ENDPOINT_NAME,
      body: { properties: { weight: 3 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { weight: 3 } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
