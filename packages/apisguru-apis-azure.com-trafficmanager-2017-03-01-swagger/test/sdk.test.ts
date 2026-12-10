import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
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

const SUBSCRIPTION = "subid";
const GROUP = "rg1";
const PROFILE = "profile1";

const PROFILES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_TEMPLATE = `${PROFILES_TEMPLATE}/{profileName}`;
const ENDPOINT_TEMPLATE = `${PROFILE_TEMPLATE}/{endpointType}/{endpointName}`;

const PROFILES_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/trafficmanagerprofiles`;
const PROFILE_PATH = `${PROFILES_PATH}/${PROFILE}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/AzureEndpoints/endpoint1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      "GET /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      `GET ${PROFILES_TEMPLATE}`,
      `DELETE ${PROFILE_TEMPLATE}`,
      `GET ${PROFILE_TEMPLATE}`,
      `PATCH ${PROFILE_TEMPLATE}`,
      `PUT ${PROFILE_TEMPLATE}`,
      `DELETE ${ENDPOINT_TEMPLATE}`,
      `GET ${ENDPOINT_TEMPLATE}`,
      `PATCH ${ENDPOINT_TEMPLATE}`,
      `PUT ${ENDPOINT_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(
      SDK_ENDPOINTS.length
    );
  });
});

describe("OrchidClient", () => {
  test("profilesListAll targets the subscription scope and sends api-version", async () => {
    const payload = { value: [{ name: PROFILE }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.profilesListAll();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/trafficmanagerprofiles`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("profilesListAllInResourceGroup forwards the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      accessToken: "token-value",
    });
    await client.profilesListAllInResourceGroup({ resourceGroupName: GROUP });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(PROFILES_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("profilesGet encodes path parameters and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PROFILE }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.profilesGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: "profile/with space",
    });
    expect(result).toEqual({ name: PROFILE });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${PROFILES_PATH}/profile%2Fwith%20space`);
  });

  test("profilesCreateOrUpdate sends the JSON body with the PUT method", async () => {
    const body = {
      location: "global",
      properties: { trafficRoutingMethod: "Performance" },
    };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: PROFILE }));
    const client = new OrchidClient({ fetch });
    const created = await client.profilesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
      body,
    });
    expect(created.name).toBe(PROFILE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PROFILE_PATH);
  });

  test("profilesUpdate uses PATCH and profilesDelete resolves for 204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : json({ name: PROFILE, properties: { profileStatus: "Disabled" } })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
    };
    const updated = await client.profilesUpdate({ ...params, body: { properties: {} } });
    expect(updated.properties?.profileStatus).toBe("Disabled");
    await expect(client.profilesDelete(params)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("endpointsCreateOrUpdate and endpointsGet use the endpoint path", async () => {
    const endpoint = {
      id: "/endpoint1",
      name: "endpoint1",
      properties: { target: "example.com", priority: 1 },
    };
    const { fetch, calls } = mockFetch(() => json(endpoint));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
      endpointType: "AzureEndpoints",
      endpointName: "endpoint1",
    };
    const created = await client.endpointsCreateOrUpdate({ ...params, body: endpoint });
    expect(created).toEqual(endpoint);
    const fetched = await client.endpointsGet(params);
    expect(fetched).toEqual(endpoint);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ENDPOINT_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("GET");
  });

  test("endpointsUpdate and endpointsDelete hit the endpoint resource", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({ boolean: true }) : json({ name: "endpoint1" })
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
      endpointType: "ExternalEndpoints",
      endpointName: "endpoint1",
    };
    await client.endpointsUpdate({ ...params, body: { properties: { weight: 2 } } });
    const deleted = await client.endpointsDelete(params);
    expect(deleted).toEqual({ boolean: true });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("profilesCheckTrafficManagerRelativeDnsNameAvailability posts the body", async () => {
    const payload = {
      name: "myname",
      nameAvailable: true,
      type: "Microsoft.Network/trafficManagerProfiles",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.profilesCheckTrafficManagerRelativeDnsNameAvailability({
      name: "myname",
      type: "Microsoft.Network/trafficManagerProfiles",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Network/checkTrafficManagerNameAvailability"
    );
  });

  test("geographicHierarchiesGetDefault decodes the default hierarchy", async () => {
    const payload = {
      properties: { geographicHierarchy: { code: "WORLD", name: "World", regions: [] } },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.geographicHierarchiesGetDefault();
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.profilesListAllInResourceGroup({
        resourceGroupName: GROUP,
        subscriptionId: SUBSCRIPTION,
      })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.geographicHierarchiesGetDefault().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.geographicHierarchiesGetDefault()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.geographicHierarchiesGetDefault()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/profiles")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      httpClient.expandPath("/subscriptions/{subscriptionId}/profiles", { subscriptionId: "" })
    ).toThrow("Missing path parameter: subscriptionId");
    expect(() => httpClient.profilesListAll()).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.geographicHierarchiesGetDefault()).rejects.toThrow("Invalid CRLF");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.geographicHierarchiesGetDefault({ signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("profiles_get handler executes the SDK call", async () => {
    const payload = { name: PROFILE, location: "global" };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "profiles_get");
    if (!tool) {
      throw new Error("profiles_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("profiles_list_all validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_list_all", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("profiles_list_all", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("endpoints_delete handler returns an acknowledgement for 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("endpoints_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
      endpointType: "AzureEndpoints",
      endpointName: "endpoint1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("endpoints_create_or_update handler forwards the endpoint body", async () => {
    const body = { properties: { target: "example.com", weight: 1 } };
    const { fetch, calls } = mockFetch(() => json(body));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("endpoints_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      profileName: PROFILE,
      endpointType: "AzureEndpoints",
      endpointName: "endpoint1",
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
