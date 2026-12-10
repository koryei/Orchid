import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DELETE_RESULT,
  ENDPOINT,
  ENDPOINT_BODY,
  ENDPOINT_NAME,
  ENDPOINT_PARAMS,
  ENDPOINT_PATH,
  GEO_HIERARCHY,
  GEO_HIERARCHY_PATH,
  HEAT_MAP,
  HEAT_MAP_PATH,
  HEAT_MAP_TYPE,
  NAME_AVAILABILITY,
  NAME_AVAILABILITY_PATH,
  PROFILE,
  PROFILE_BODY,
  PROFILE_LIST,
  PROFILE_NAME,
  PROFILE_PARAMS,
  PROFILE_PATH,
  PROFILES_PATH,
  RG,
  RG_PROFILES_PATH,
  SUB_ID,
} from "./fixtures";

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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: NAME_AVAILABILITY_PATH,
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "GeographicHierarchies_GetDefault",
      "Profiles_ListBySubscription",
      "Profiles_ListByResourceGroup",
      "Profiles_Delete",
      "Profiles_Get",
      "Profiles_Update",
      "Profiles_CreateOrUpdate",
      "HeatMap_Get",
      "Endpoints_Delete",
      "Endpoints_Get",
      "Endpoints_Update",
      "Endpoints_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("sends api-version, Accept and bearer auth on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.profilesGet(PROFILE_PARAMS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(PROFILE_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("profilesCheckTrafficManagerRelativeDnsNameAvailability posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = createClient({ fetch });
    const result = await client.profilesCheckTrafficManagerRelativeDnsNameAvailability({
      name: PROFILE_NAME,
      type: "Microsoft.Network/trafficManagerProfiles",
    });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(NAME_AVAILABILITY_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: PROFILE_NAME,
      type: "Microsoft.Network/trafficManagerProfiles",
    });
  });

  test("geographicHierarchiesGetDefault returns the geographic tree", async () => {
    const { fetch, calls } = mockFetch(() => json(GEO_HIERARCHY));
    const client = new OrchidClient({ fetch });
    const result = await client.geographicHierarchiesGetDefault();
    expect(result.properties?.geographicHierarchy?.code).toBe("WORLD");
    expect(calls[0]?.url.pathname).toBe(GEO_HIERARCHY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("profilesListBySubscription and profilesListByResourceGroup scope correctly", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE_LIST));
    const client = new OrchidClient({ fetch });
    const bySubscription = await client.profilesListBySubscription({ subscriptionId: SUB_ID });
    const byResourceGroup = await client.profilesListByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(bySubscription.value).toHaveLength(1);
    expect(byResourceGroup.value?.[0]?.name).toBe(PROFILE_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([PROFILES_PATH, RG_PROFILES_PATH]);
  });

  test("profilesGet and profilesDelete share the profile route", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json(DELETE_RESULT) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const profile = await client.profilesGet(PROFILE_PARAMS);
    expect(profile.properties?.trafficRoutingMethod).toBe("Performance");
    const deleted = await client.profilesDelete(PROFILE_PARAMS);
    expect(deleted?.boolean).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([PROFILE_PATH, PROFILE_PATH]);
  });

  test("profilesCreateOrUpdate uses PUT and profilesUpdate uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(PROFILE, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.profilesCreateOrUpdate(PROFILE_PARAMS, PROFILE_BODY);
    expect(created.name).toBe(PROFILE_NAME);
    await client.profilesUpdate(PROFILE_PARAMS, PROFILE_BODY);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PROFILE_BODY);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(PROFILE_BODY);
  });

  test("heatMapGet serializes the viewport as comma separated query pairs", async () => {
    const { fetch, calls } = mockFetch(() => json(HEAT_MAP));
    const client = new OrchidClient({ fetch });
    const result = await client.heatMapGet({
      ...PROFILE_PARAMS,
      heatMapType: HEAT_MAP_TYPE,
      topLeft: [10, 50.001],
      botRight: [-50.001, 80],
    });
    expect(result.properties?.trafficFlows).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(HEAT_MAP_PATH);
    expect(calls[0]?.url.searchParams.get("topLeft")).toBe("10,50.001");
    expect(calls[0]?.url.searchParams.get("botRight")).toBe("-50.001,80");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-03-01");
  });

  test("endpoint CRUD operations reach the composite endpoint route", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return empty();
      }
      if (init?.method === "PUT") {
        return json(ENDPOINT, 201);
      }
      return json(ENDPOINT);
    });
    const client = new OrchidClient({ fetch });
    const fetched = await client.endpointsGet(ENDPOINT_PARAMS);
    expect(fetched.name).toBe(ENDPOINT_NAME);
    const updated = await client.endpointsUpdate(ENDPOINT_PARAMS, ENDPOINT_BODY);
    expect(updated.properties?.endpointStatus).toBe("Enabled");
    const created = await client.endpointsCreateOrUpdate(ENDPOINT_PARAMS, ENDPOINT_BODY);
    expect(created.name).toBe(ENDPOINT_NAME);
    const removed = await client.endpointsDelete(ENDPOINT_PARAMS);
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    for (const call of calls) {
      expect(call.url.pathname).toBe(ENDPOINT_PATH);
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(PROFILE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.profilesGet(PROFILE_PARAMS)).resolves.toEqual(PROFILE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.profilesListBySubscription({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.profilesGet(PROFILE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.geographicHierarchiesGetDefault()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(PROFILES_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(GEO_HIERARCHY_PATH).toString()).toContain(GEO_HIERARCHY_PATH);

    const { fetch } = mockFetch(() => json(PROFILE));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.profilesGet(PROFILE_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.geographicHierarchiesGetDefault({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("geographic_hierarchies_get_default handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GEO_HIERARCHY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "geographic_hierarchies_get_default");
    if (!tool) {
      throw new Error("geographic_hierarchies_get_default tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GEO_HIERARCHY));
  });

  test("profiles_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("profiles_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      profileName: "../../etc/passwd",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("profiles_get", PROFILE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("profiles_create_or_update and profiles_delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => (init?.method === "DELETE" ? empty() : json(PROFILE)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("profiles_create_or_update", {
      ...PROFILE_PARAMS,
      body: { location: "global", properties: { trafficRoutingMethod: "Priority" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PROFILE_NAME);
    const deleted = await server.callTool("profiles_delete", PROFILE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("endpoint tools and heat map tool reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.includes("/heatMaps/")) {
        return json(HEAT_MAP);
      }
      if (init?.method === "DELETE") {
        return empty();
      }
      return json(ENDPOINT);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("endpoints_get", ENDPOINT_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("endpoints_update", { ...ENDPOINT_PARAMS, body: ENDPOINT_BODY })).isError).toBeUndefined();
    expect(
      (await server.callTool("endpoints_create_or_update", { ...ENDPOINT_PARAMS, body: ENDPOINT_BODY })).isError
    ).toBeUndefined();
    expect((await server.callTool("endpoints_delete", ENDPOINT_PARAMS)).isError).toBeUndefined();
    const heatMap = await server.callTool("heat_map_get", {
      ...PROFILE_PARAMS,
      heatMapType: HEAT_MAP_TYPE,
    });
    expect(heatMap.isError).toBeUndefined();
    expect(JSON.parse(heatMap.content[0]?.text ?? "{}").name).toBe(HEAT_MAP_TYPE);
    expect(calls).toHaveLength(5);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE", "GET"]);
  });

  test("name availability and listing tools return the mocked payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname === NAME_AVAILABILITY_PATH ? json(NAME_AVAILABILITY) : json(PROFILE_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const availability = await server.callTool("profiles_check_name_availability", {
      body: { name: PROFILE_NAME, type: "Microsoft.Network/trafficManagerProfiles" },
    });
    expect(availability.isError).toBeUndefined();
    expect(JSON.parse(availability.content[0]?.text ?? "{}").reason).toBe("AlreadyExists");
    const bySubscription = await server.callTool("profiles_list_by_subscription", { subscriptionId: SUB_ID });
    expect(bySubscription.isError).toBeUndefined();
    const byGroup = await server.callTool("profiles_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(byGroup.isError).toBeUndefined();
    const updated = await server.callTool("profiles_update", { ...PROFILE_PARAMS, body: PROFILE_BODY });
    expect(updated.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-trafficmanager-2018-03-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
