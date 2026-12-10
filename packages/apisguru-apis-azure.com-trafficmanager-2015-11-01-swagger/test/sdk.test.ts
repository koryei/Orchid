import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TrafficManagerClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ProfilesCreateOrUpdateInput,
  ProfilesListAllInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const PROFILE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/trafficmanagerprofiles/profile-1",
  name: "profile-1",
  type: "Microsoft.Network/trafficmanagerprofiles",
  location: "global",
  properties: {
    profileStatus: "Enabled",
    trafficRoutingMethod: "Performance",
    dnsConfig: { relativeName: "profile-1", fqdn: "profile-1.trafficmanager.net", ttl: 30 },
    monitorConfig: { protocol: "HTTP", port: 80, path: "/", profileMonitorStatus: "Online" },
    endpoints: [],
  },
};

const ENDPOINT = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/trafficmanagerprofiles/profile-1/externalEndpoints/ep-1",
  name: "ep-1",
  type: "Microsoft.Network/trafficmanagerprofiles/externalEndpoints",
  properties: {
    target: "example.com",
    endpointStatus: "Enabled",
    weight: 1,
    priority: 1,
    endpointLocation: "West US",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 Traffic Manager operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const base =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
    expect(keys.has("POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles")).toBe(true);
    expect(keys.has(`GET ${base}`)).toBe(true);
    for (const method of ["DELETE", "GET", "PATCH", "PUT"]) {
      expect(keys.has(`${method} ${base}/{profileName}`)).toBe(true);
      expect(keys.has(`${method} ${base}/{profileName}/{endpointType}/{endpointName}`)).toBe(true);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("traffic_manager_profiles_get")?.method).toBe("GET");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg/providers");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("back\\slash")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("TrafficManagerClient", () => {
  test("checkNameAvailability POSTs the body and returns availability", async () => {
    const mock = makeFetch([jsonResponse({ name: "profile-1", type: "Microsoft.Network/trafficmanagerprofiles", nameAvailable: true, reason: "", message: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({ body: { name: "profile-1", type: "Microsoft.Network/trafficmanagerprofiles" } });

    expect(result?.nameAvailable).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ name: "profile-1", type: "Microsoft.Network/trafficmanagerprofiles" }));
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/checkTrafficManagerNameAvailability");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
  });

  test("listAllProfiles hits the subscription-level endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [PROFILE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllProfiles({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("profile-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/trafficmanagerprofiles"
    );
  });

  test("listProfilesInResourceGroup scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [PROFILE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listProfilesInResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/trafficmanagerprofiles"
    );
  });

  test("getProfile returns the profile", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = new TrafficManagerClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getProfile({ subscriptionId: "sub-1", resourceGroupName: "rg", profileName: "profile-1" });

    expect(result?.properties?.trafficRoutingMethod).toBe("Performance");
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/trafficmanagerprofiles/profile-1"
    );
  });

  test("createOrUpdateProfile PUTs the profile body", async () => {
    const mock = makeFetch([jsonResponse(PROFILE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateProfile({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      body: { location: "global", properties: { trafficRoutingMethod: "Priority" } },
    });

    expect(result?.name).toBe("profile-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(
      JSON.stringify({ location: "global", properties: { trafficRoutingMethod: "Priority" } })
    );
  });

  test("updateProfile PATCHes the profile body", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateProfile({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      body: { tags: { env: "test" } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { env: "test" } }));
  });

  test("deleteProfile accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteProfile({ subscriptionId: "sub-1", resourceGroupName: "rg", profileName: "profile-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getEndpoint builds the nested endpoint path", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      endpointType: "externalEndpoints",
      endpointName: "ep-1",
    });

    expect(result?.properties?.target).toBe("example.com");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/trafficmanagerprofiles/profile-1/externalEndpoints/ep-1"
    );
  });

  test("createOrUpdateEndpoint PUTs the endpoint body", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      endpointType: "externalEndpoints",
      endpointName: "ep-1",
      body: { properties: { target: "example.org" } },
    });

    expect(result?.name).toBe("ep-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ properties: { target: "example.org" } }));
  });

  test("updateEndpoint PATCHes the endpoint body", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      endpointType: "externalEndpoints",
      endpointName: "ep-1",
      body: { properties: { weight: 5 } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ properties: { weight: 5 } }));
  });

  test("deleteEndpoint accepts 200 with an empty body", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteEndpoint({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      endpointType: "externalEndpoints",
      endpointName: "ep-1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [PROFILE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAllProfiles({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAllProfiles({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getProfile({ subscriptionId: "sub-1", resourceGroupName: "rg", profileName: "missing" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAllProfiles({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllProfiles({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllProfiles({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllProfiles({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("traffic_manager_profiles_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(PROFILE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "traffic_manager_profiles_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(PROFILE);
    expect(mock.calls.length).toBe(1);
  });

  test("traffic_manager_profiles_create_or_update handler sends the profile body", async () => {
    const mock = makeFetch([jsonResponse(PROFILE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "traffic_manager_profiles_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      body: { location: "global", properties: { trafficRoutingMethod: "Weighted" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Weighted");
  });

  test("traffic_manager_endpoints_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "traffic_manager_endpoints_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      endpointType: "externalEndpoints",
      endpointName: "ep-1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("traffic_manager_endpoints_get handler returns the endpoint", async () => {
    const mock = makeFetch([jsonResponse(ENDPOINT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "traffic_manager_endpoints_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      profileName: "profile-1",
      endpointType: "externalEndpoints",
      endpointName: "ep-1",
    });
    expect(result).toEqual(ENDPOINT);
  });

  test("traffic_manager_profiles_check_name_availability handler posts the body", async () => {
    const mock = makeFetch([jsonResponse({ name: "profile-1", nameAvailable: false, reason: "AlreadyExists" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "traffic_manager_profiles_check_name_availability");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ body: { name: "profile-1", type: "Microsoft.Network/trafficmanagerprofiles" } });
    expect(result).toEqual({ name: "profile-1", nameAvailable: false, reason: "AlreadyExists" });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("traffic_manager_profiles_delete handler resolves a 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "traffic_manager_profiles_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg", profileName: "profile-1" });
    expect(result).toEqual({ deleted: true });
  });
});

describe("Zod schemas", () => {
  test("ProfilesListAllInput rejects unknown properties", () => {
    expect(ProfilesListAllInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ProfilesListAllInput rejects an empty subscription id", () => {
    expect(ProfilesListAllInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ProfilesCreateOrUpdateInput requires the body", () => {
    expect(
      ProfilesCreateOrUpdateInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", profileName: "p" }).success
    ).toBe(false);
    expect(
      ProfilesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        profileName: "p",
        body: { properties: { dnsConfig: { ttl: 30 } } },
      }).success
    ).toBe(true);
  });
});
