import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Endpoint,
  type FetchLike,
  type Profile,
  type ProfileListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const SUB_ID = "e68d4145-c9ae-4667-925d-c51c8d88ad73";
const RESOURCE_GROUP = "azuresdkfornetautoresttrafficmanager3640";
const PROFILE_NAME = "azuresdkfornetautoresttrafficmanager1005";
const ENDPOINT_TYPE = "ExternalEndpoints";
const ENDPOINT_NAME = "My external endpoint";

const SUBSCRIPTION_PROFILES = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/trafficmanagerprofiles`;
const RESOURCE_GROUP_PROFILES = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/trafficmanagerprofiles`;
const PROFILE_PATH = `${RESOURCE_GROUP_PROFILES}/${PROFILE_NAME}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/${ENDPOINT_TYPE}/${encodeURIComponent(ENDPOINT_NAME)}`;

const PROFILE: Profile = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/trafficManagerProfiles/${PROFILE_NAME}`,
  name: PROFILE_NAME,
  type: "Microsoft.Network/trafficManagerProfiles",
  location: "global",
  tags: {},
  properties: {
    dnsConfig: { fqdn: "example.trafficmanager.net", relativeName: PROFILE_NAME, ttl: 35 },
    endpoints: [],
    monitorConfig: {
      intervalInSeconds: 30,
      path: "/testpath.aspx",
      port: 80,
      profileMonitorStatus: "Online",
      protocol: "HTTP",
      timeoutInSeconds: 10,
      toleratedNumberOfFailures: 3,
    },
    profileStatus: "Enabled",
    trafficRoutingMethod: "Performance",
  },
};

const PROFILE_LIST: ProfileListResult = { value: [PROFILE] };

const ENDPOINT: Endpoint = {
  id: `${PROFILE_PATH}/${ENDPOINT_TYPE}/${ENDPOINT_NAME}`,
  name: ENDPOINT_NAME,
  type: "Microsoft.Network/trafficManagerProfiles/externalEndpoints",
  properties: {
    endpointLocation: "North Europe",
    endpointMonitorStatus: "CheckingEndpoint",
    endpointStatus: "Enabled",
    priority: 1,
    target: "foobar.contoso.com",
    weight: 1,
  },
};

const PROFILE_PARAMS = { resourceGroupName: RESOURCE_GROUP, profileName: PROFILE_NAME } as const;
const ENDPOINT_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  profileName: PROFILE_NAME,
  endpointType: ENDPOINT_TYPE,
  endpointName: ENDPOINT_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      "GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("OrchidClient profiles", () => {
  test("listProfilesBySubscription hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listProfilesBySubscription();
    expect(result).toEqual(PROFILE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PROFILES);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listProfilesByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listProfilesByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PROFILES);
  });

  test("getProfile interpolates resource group and profile name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getProfile(PROFILE_PARAMS);
    expect(result.properties?.trafficRoutingMethod).toBe("Performance");
    expect(calls[0]?.url.pathname).toBe(PROFILE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateProfile sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateProfile(PROFILE_PARAMS, { location: "global" });
    expect(created.name).toBe(PROFILE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "global" });
  });

  test("updateProfile uses PATCH and deleteProfile tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateProfile(PROFILE_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("global");
    const deleted = await client.deleteProfile(PROFILE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });
});

describe("OrchidClient endpoints", () => {
  test("getEndpoint, createOrUpdateEndpoint, updateEndpoint and deleteEndpoint use the endpoint path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENDPOINT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getEndpoint(ENDPOINT_PARAMS);
    expect(fetched.name).toBe(ENDPOINT_NAME);
    await client.createOrUpdateEndpoint(ENDPOINT_PARAMS, { properties: { target: "a.example.com" } });
    await client.updateEndpoint(ENDPOINT_PARAMS, { properties: { weight: 2 } });
    const removed = await client.deleteEndpoint(ENDPOINT_PARAMS);
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === ENDPOINT_PATH)).toBe(true);
  });
});

describe("OrchidClient provider operations", () => {
  test("checkTrafficManagerRelativeDnsNameAvailability posts the request body", async () => {
    const payload = { name: "azsmnet4696", nameAvailable: false, reason: "AlreadyExists" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkTrafficManagerRelativeDnsNameAvailability({ name: "azsmnet4696" });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Network/checkTrafficManagerNameAvailability");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "azsmnet4696" });
  });

  test("getGeographicHierarchyDefault reads the default hierarchy", async () => {
    const hierarchy = {
      name: "default",
      type: "Microsoft.Network/trafficManagerGeographicHierarchies",
      properties: { geographicHierarchy: { code: "WORLD", name: "World", regions: [] } },
    };
    const { fetch, calls } = mockFetch(() => json(hierarchy));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getGeographicHierarchyDefault();
    expect(result.properties?.geographicHierarchy?.code).toBe("WORLD");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProfile(PROFILE_PARAMS)).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProfilesBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getProfile(PROFILE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listProfilesBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/profiles")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.getProfile(PROFILE_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listProfilesBySubscription({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getProfile(PROFILE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("profiles_list_by_subscription handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(PROFILE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "profiles_list_by_subscription");
    if (!tool) {
      throw new Error("profiles_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROFILE_LIST));
  });

  test("profiles_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("profiles_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      profileName: PROFILE_NAME,
      extra: true,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("profiles_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      profileName: PROFILE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("profile write tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(PROFILE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, profileName: PROFILE_NAME };
    const created = await server.callTool("profiles_create_or_update", {
      ...base,
      profile: { location: "global", properties: { trafficRoutingMethod: "Priority" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PROFILE_NAME);
    const updated = await server.callTool("profiles_update", { ...base, profile: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("profiles_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("endpoint tools dispatch to the endpoint path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENDPOINT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      profileName: PROFILE_NAME,
      endpointType: ENDPOINT_TYPE,
      endpointName: ENDPOINT_NAME,
    };
    await server.callTool("endpoints_get", base);
    await server.callTool("endpoints_create_or_update", { ...base, endpoint: { properties: { priority: 1 } } });
    await server.callTool("endpoints_update", { ...base, endpoint: { properties: { weight: 5 } } });
    await server.callTool("endpoints_delete", base);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === ENDPOINT_PATH)).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
