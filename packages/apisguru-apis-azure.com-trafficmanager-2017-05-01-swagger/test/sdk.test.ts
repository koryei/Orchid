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
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/trafficManagerProfiles/p1",
  location: "global",
  name: "p1",
  properties: {
    dnsConfig: { fqdn: "p1.trafficmanager.net", relativeName: "p1", ttl: 30 },
    endpoints: [],
    monitorConfig: { port: 80, protocol: "HTTP" },
    profileStatus: "Enabled",
    trafficRoutingMethod: "Performance",
  },
  type: "Microsoft.Network/trafficManagerProfiles",
};

const ENDPOINT: Endpoint = {
  id: `${PROFILE.id}/externalEndpoints/e1`,
  name: "e1",
  properties: { endpointStatus: "Enabled", priority: 1, target: "example.test", weight: 1 },
  type: "Microsoft.Network/trafficManagerProfiles/externalEndpoints",
};

const PROFILE_LIST: ProfileListResult = { value: [PROFILE] };

const SUB = "sub-id";
const RG = "my-rg";
const PROFILE_NAME = "p1";
const ENDPOINT_TYPE = "ExternalEndpoints";
const ENDPOINT_NAME = "e1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkTrafficManagerRelativeDnsNameAvailability posts the body with api-version", async () => {
    const availability = {
      name: "azsmnet5403",
      nameAvailable: true,
      type: "Microsoft.Network/trafficManagerProfiles",
    };
    const { fetch, calls } = mockFetch(() => json(availability));
    const client = new OrchidClient({ fetch });
    const result = await client.checkTrafficManagerRelativeDnsNameAvailability({
      name: "azsmnet5403",
      type: "Microsoft.Network/trafficManagerProfiles",
    });
    expect(result).toEqual(availability);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/checkTrafficManagerNameAvailability");
    expect(url.searchParams.get("api-version")).toBe("2017-05-01");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      name: "azsmnet5403",
      type: "Microsoft.Network/trafficManagerProfiles",
    });
  });

  test("geographicHierarchiesGetDefault fetches the default hierarchy", async () => {
    const hierarchy = {
      id: "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      name: "default",
      properties: { geographicHierarchy: { code: "WORLD", name: "World", regions: [] } },
      type: "Microsoft.Network/trafficManagerGeographicHierarchies",
    };
    const { fetch, calls } = mockFetch(() => json(hierarchy));
    const client = createClient({ fetch });
    const result = await client.geographicHierarchiesGetDefault({ apiVersion: "2017-05-01" });
    expect(result).toEqual(hierarchy);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default"
    );
  });

  test("profile list operations encode path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch });
    const bySubscription = await client.profilesListBySubscription({ subscriptionId: SUB });
    expect(bySubscription).toEqual(PROFILE_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/trafficmanagerprofiles`
    );
    const byGroup = await client.profilesListByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: "rg name",
    });
    expect(byGroup.value).toHaveLength(1);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20name/providers/Microsoft.Network/trafficmanagerprofiles`
    );
    expect(calls[1]?.method).toBe("GET");
  });

  test("profile CRUD uses GET, PUT, PATCH and DELETE on the profile path", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(PROFILE);
    });
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const params = { subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE_NAME };
    const expectedPath = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/trafficmanagerprofiles/${PROFILE_NAME}`;

    expect(await client.profilesGet(params)).toEqual(PROFILE);
    expect(await client.profilesCreateOrUpdate(params, PROFILE)).toEqual(PROFILE);
    expect(await client.profilesUpdate(params, { tags: { env: "test" } })).toEqual(PROFILE);
    expect(await client.profilesDelete(params)).toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(expectedPath);
      expect(call.headers.get("Authorization")).toBe("Bearer token-value");
      expect(call.headers.get("Accept")).toBe("application/json");
    }
    expect(calls[1]?.body).toBe(JSON.stringify(PROFILE));
  });

  test("endpoint CRUD covers every endpoint method", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENDPOINT)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE_NAME,
      endpointType: ENDPOINT_TYPE,
      endpointName: ENDPOINT_NAME,
    };
    const expectedPath =
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/trafficmanagerprofiles/${PROFILE_NAME}` +
      `/${ENDPOINT_TYPE}/${ENDPOINT_NAME}`;

    expect(await client.endpointsGet(params)).toEqual(ENDPOINT);
    expect(await client.endpointsCreateOrUpdate(params, ENDPOINT)).toEqual(ENDPOINT);
    expect(await client.endpointsUpdate(params, { properties: { weight: 2 } })).toEqual(ENDPOINT);
    expect(await client.endpointsDelete(params)).toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(expectedPath);
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.profilesListBySubscription({ subscriptionId: SUB })).resolves.toEqual(PROFILE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.profilesListBySubscription({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.profilesListBySubscription({ subscriptionId: SUB })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path parameters and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.profilesListBySubscription({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
    expect(() =>
      client.profilesGet({ subscriptionId: SUB, resourceGroupName: "", profileName: PROFILE_NAME })
    ).toThrow("Missing required path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.Network/checkTrafficManagerNameAvailability")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.profilesListBySubscription({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK call for read operations", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/providers/Microsoft.Network/checkTrafficManagerNameAvailability") {
        return json({ name: "p1", nameAvailable: false, reason: "AlreadyExists" });
      }
      if (url.pathname === "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default") {
        return json({ name: "default", properties: { geographicHierarchy: { code: "WORLD" } } });
      }
      if (url.pathname.endsWith(`/${ENDPOINT_TYPE}/${ENDPOINT_NAME}`)) {
        return json(ENDPOINT);
      }
      if (url.pathname.endsWith(`/${PROFILE_NAME}`)) {
        return json(PROFILE);
      }
      return json(PROFILE_LIST);
    });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const call = async (name: string, input: unknown): Promise<string> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`missing tool ${name}`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      const text = result.content[0]?.text ?? "";
      return text;
    };

    expect(JSON.parse(await call("profiles_check_traffic_manager_relative_dns_name_availability", { name: "p1" }))).toEqual(
      { name: "p1", nameAvailable: false, reason: "AlreadyExists" }
    );
    expect(JSON.parse(await call("geographic_hierarchies_get_default", {}))).toEqual({
      name: "default",
      properties: { geographicHierarchy: { code: "WORLD" } },
    });
    expect(JSON.parse(await call("profiles_list_by_subscription", { subscriptionId: SUB }))).toEqual(PROFILE_LIST);
    expect(
      JSON.parse(await call("profiles_list_by_resource_group", { subscriptionId: SUB, resourceGroupName: RG }))
    ).toEqual(PROFILE_LIST);
    expect(
      JSON.parse(await call("profiles_get", { subscriptionId: SUB, resourceGroupName: RG, profileName: PROFILE_NAME }))
    ).toEqual(PROFILE);
    expect(
      JSON.parse(
        await call("endpoints_get", {
          subscriptionId: SUB,
          resourceGroupName: RG,
          profileName: PROFILE_NAME,
          endpointType: ENDPOINT_TYPE,
          endpointName: ENDPOINT_NAME,
        })
      )
    ).toEqual(ENDPOINT);
    expect(calls).toHaveLength(6);
  });

  test("write handlers send PUT, PATCH and DELETE requests", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENDPOINT)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const endpointInput = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE_NAME,
      endpointType: ENDPOINT_TYPE,
      endpointName: ENDPOINT_NAME,
      body: ENDPOINT,
    };
    const profileInput = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE_NAME,
      body: PROFILE,
    };
    const runTool = async (name: string, input: unknown): Promise<void> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`missing tool ${name}`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    };

    await runTool("profiles_create_or_update", profileInput);
    await runTool("profiles_update", profileInput);
    await runTool("profiles_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE_NAME,
    });
    await runTool("endpoints_create_or_update", endpointInput);
    await runTool("endpoints_update", endpointInput);
    await runTool("endpoints_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE_NAME,
      endpointType: ENDPOINT_TYPE,
      endpointName: ENDPOINT_NAME,
    });

    expect(calls.map((entry) => entry.method)).toEqual(["PUT", "PATCH", "DELETE", "PUT", "PATCH", "DELETE"]);
  });

  test("validates input and reports HTTP failures through the server", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const failure = await server.callTool("profiles_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      profileName: PROFILE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
