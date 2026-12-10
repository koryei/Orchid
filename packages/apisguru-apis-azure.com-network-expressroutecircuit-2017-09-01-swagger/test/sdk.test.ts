import { describe, expect, it, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ARP_TABLE,
  AUTHORIZATION,
  AUTHORIZATION_LIST,
  AUTHORIZATION_RESOURCE,
  AUTH_PATH,
  CIRCUIT,
  CIRCUIT_BODY,
  CIRCUIT_LIST,
  CIRCUIT_PARAMS,
  CIRCUIT_PATH,
  CIRCUIT_RESOURCE,
  DEVICE_PATH,
  GROUP_CIRCUITS_PATH,
  PEERING,
  PEERING_LIST,
  PEERING_PARAMS,
  PEERING_PATH,
  PEERING_RESOURCE,
  PROVIDER_LIST,
  RG,
  ROUTES_SUMMARY,
  ROUTES_TABLE,
  STATS,
  SUB_CIRCUITS_PATH,
  SUB_ID,
  SUB_PROVIDERS_PATH,
  TAGS_BODY,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(20);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(20);
    for (const operationId of [
      "ExpressRouteCircuits_ListAll",
      "ExpressRouteServiceProviders_List",
      "ExpressRouteCircuits_List",
      "ExpressRouteCircuits_Delete",
      "ExpressRouteCircuits_Get",
      "ExpressRouteCircuits_UpdateTags",
      "ExpressRouteCircuits_CreateOrUpdate",
      "ExpressRouteCircuitAuthorizations_List",
      "ExpressRouteCircuitAuthorizations_Delete",
      "ExpressRouteCircuitAuthorizations_Get",
      "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      "ExpressRouteCircuitPeerings_List",
      "ExpressRouteCircuitPeerings_Delete",
      "ExpressRouteCircuitPeerings_Get",
      "ExpressRouteCircuitPeerings_CreateOrUpdate",
      "ExpressRouteCircuits_ListArpTable",
      "ExpressRouteCircuits_ListRoutesTable",
      "ExpressRouteCircuits_ListRoutesTableSummary",
      "ExpressRouteCircuits_GetPeeringStats",
      "ExpressRouteCircuits_GetStats",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("subscription scoped listings hit circuit and provider paths with auth headers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === SUB_PROVIDERS_PATH ? json(PROVIDER_LIST) : json(CIRCUIT_LIST)
    );
    const client = createClient({ fetch, accessToken: "token-123" });
    const circuits = await client.expressRouteCircuitsListAll(SUB_ID);
    const providers = await client.expressRouteServiceProvidersList(SUB_ID);
    expect(circuits.value?.[0]?.name).toBe(CIRCUIT);
    expect(providers.value?.[0]?.name).toBe("Equinix");
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_CIRCUITS_PATH, SUB_PROVIDERS_PATH]);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("resource group listing and circuit get share interpolated paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === GROUP_CIRCUITS_PATH ? json(CIRCUIT_LIST) : json(CIRCUIT_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.expressRouteCircuitsList({ subscriptionId: SUB_ID, resourceGroupName: RG });
    const one = await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    expect(list.value).toHaveLength(1);
    expect(one.sku?.tier).toBe("Standard");
    expect(calls.map((call) => call.url.pathname)).toEqual([GROUP_CIRCUITS_PATH, CIRCUIT_PATH]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("create, patch tags and delete use PUT, PATCH and DELETE on the circuit path", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(CIRCUIT_RESOURCE, init?.method === "PUT" ? 201 : 200);
    });
    const client = new OrchidClient({ fetch });
    const created = await client.expressRouteCircuitsCreateOrUpdate(CIRCUIT_PARAMS, CIRCUIT_BODY);
    expect(created.name).toBe(CIRCUIT);
    const patched = await client.expressRouteCircuitsUpdateTags(CIRCUIT_PARAMS, TAGS_BODY);
    expect(patched.tags).toEqual({ tag1: "value1" });
    const deleted = await client.expressRouteCircuitsDelete(CIRCUIT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([CIRCUIT_PATH, CIRCUIT_PATH, CIRCUIT_PATH]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CIRCUIT_BODY);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(TAGS_BODY);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("authorization operations target the authorization path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return json(url.pathname.endsWith("/authorizations") ? AUTHORIZATION_LIST : AUTHORIZATION_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.expressRouteCircuitAuthorizationsList(CIRCUIT_PARAMS);
    expect(list.value?.[0]?.name).toBe(AUTHORIZATION);
    const authParams = { ...CIRCUIT_PARAMS, authorizationName: AUTHORIZATION };
    const created = await client.expressRouteCircuitAuthorizationsCreateOrUpdate(authParams, {
      properties: { authorizationKey: "key-123" },
    });
    expect(created.properties?.authorizationKey).toBe("key-123");
    const fetched = await client.expressRouteCircuitAuthorizationsGet(authParams);
    expect(fetched.id).toBe(AUTH_PATH);
    await client.expressRouteCircuitAuthorizationsDelete(authParams);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${CIRCUIT_PATH}/authorizations`);
    expect(calls.slice(1).map((call) => call.url.pathname)).toEqual([AUTH_PATH, AUTH_PATH, AUTH_PATH]);
  });

  test("peering operations target the peering path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(url.pathname.endsWith("/peerings") ? PEERING_LIST : PEERING_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.expressRouteCircuitPeeringsList(CIRCUIT_PARAMS);
    expect(list.value?.[0]?.properties?.vlanId).toBe(200);
    const created = await client.expressRouteCircuitPeeringsCreateOrUpdate(PEERING_PARAMS, {
      properties: { vlanId: 200, peeringType: "AzurePrivatePeering" },
    });
    expect(created.name).toBe(PEERING);
    const fetched = await client.expressRouteCircuitPeeringsGet(PEERING_PARAMS);
    expect(fetched.id).toBe(PEERING_PATH);
    await client.expressRouteCircuitPeeringsDelete(PEERING_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "GET", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${CIRCUIT_PATH}/peerings`);
    expect(calls.slice(1).map((call) => call.url.pathname)).toEqual([PEERING_PATH, PEERING_PATH, PEERING_PATH]);
  });

  test("arp, routes and summary tables post to the device path routes", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/routeTablesSummary/primary")) {
        return json(ROUTES_SUMMARY);
      }
      return url.pathname.includes("/routeTables/") ? json(ROUTES_TABLE) : json(ARP_TABLE);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...PEERING_PARAMS, devicePath: DEVICE_PATH };
    const arp = await client.expressRouteCircuitsListArpTable(params);
    const routes = await client.expressRouteCircuitsListRoutesTable(params);
    const summary = await client.expressRouteCircuitsListRoutesTableSummary(params);
    expect(arp.value?.[0]?.macAddress).toBe("00-11-22-33-44-55");
    expect(routes.value?.[0]?.network).toBe("10.0.0.0/24");
    expect(summary.value?.[0]?.statePfxRcd).toBe("Active");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
    ]);
  });

  test("stats operations read circuit and peering stats", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new OrchidClient({ fetch });
    const peeringStats = await client.expressRouteCircuitsGetPeeringStats(PEERING_PARAMS);
    const circuitStats = await client.expressRouteCircuitsGetStats(CIRCUIT_PARAMS);
    expect(peeringStats.primarybytesIn).toBe(20);
    expect(circuitStats.secondarybytesOut).toBe(10);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${PEERING_PATH}/stats`, `${CIRCUIT_PATH}/stats`]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CIRCUIT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).resolves.toEqual(CIRCUIT_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteCircuitsListAll(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  it("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteCircuitsGet(CIRCUIT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsListAll(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/circuits")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_CIRCUITS_PATH, { subscriptionId: SUB_ID }).toString()).toContain(SUB_CIRCUITS_PATH);

    const { fetch } = mockFetch(() => json(CIRCUIT_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.expressRouteCircuitsListAll(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.expressRouteCircuitsListAll(SUB_ID, { signal: controller.signal })).rejects.toThrow(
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

  test("subscription and resource group tools execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === SUB_PROVIDERS_PATH ? json(PROVIDER_LIST) : json(CIRCUIT_LIST)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listAll = tools.find((entry) => entry.name === "express_route_circuits_list_all");
    const providers = tools.find((entry) => entry.name === "express_route_service_providers_list");
    const grouped = tools.find((entry) => entry.name === "express_route_circuits_list");
    if (!listAll || !providers || !grouped) {
      throw new Error("expected MCP tools are missing");
    }
    const all = await listAll.handler({ subscriptionId: SUB_ID });
    expect(all.isError).toBeUndefined();
    expect(JSON.parse(all.content[0]?.text ?? "{}").value).toHaveLength(1);
    const providerResult = await providers.handler({ subscriptionId: SUB_ID, apiVersion: "2017-09-01" });
    expect(providerResult.isError).toBeUndefined();
    const groupResult = await grouped.handler({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(groupResult.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      SUB_CIRCUITS_PATH,
      SUB_PROVIDERS_PATH,
      GROUP_CIRCUITS_PATH,
    ]);
  });

  test("circuit CRUD tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PATCH") {
        return json(CIRCUIT_RESOURCE);
      }
      return json(CIRCUIT_RESOURCE, init?.method === "PUT" ? 201 : 200);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_circuits_get", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const fetched = await server.callTool("express_route_circuits_get", CIRCUIT_PARAMS);
    expect(fetched.isError).toBeUndefined();
    const created = await server.callTool("express_route_circuits_create_or_update", {
      ...CIRCUIT_PARAMS,
      body: CIRCUIT_BODY,
    });
    expect(created.isError).toBeUndefined();
    const patched = await server.callTool("express_route_circuits_update_tags", {
      ...CIRCUIT_PARAMS,
      body: TAGS_BODY,
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("express_route_circuits_delete", CIRCUIT_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);

    const failing = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({}, 404)).fetch }));
    const failure = await failing.callTool("express_route_circuits_get", CIRCUIT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("authorization and peering tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/authorizations")) {
        return json(AUTHORIZATION_LIST);
      }
      if (url.pathname.endsWith("/peerings")) {
        return json(PEERING_LIST);
      }
      return url.pathname.includes("/authorizations/") ? json(AUTHORIZATION_RESOURCE) : json(PEERING_RESOURCE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const auths = await server.callTool("express_route_circuit_authorizations_list", CIRCUIT_PARAMS);
    expect(auths.isError).toBeUndefined();
    const peerings = await server.callTool("express_route_circuit_peerings_list", CIRCUIT_PARAMS);
    expect(peerings.isError).toBeUndefined();
    const authParams = { ...CIRCUIT_PARAMS, authorizationName: AUTHORIZATION };
    expect((await server.callTool("express_route_circuit_authorizations_get", authParams)).isError).toBeUndefined();
    expect((await server.callTool("express_route_circuit_peerings_get", PEERING_PARAMS)).isError).toBeUndefined();
    const createdAuth = await server.callTool("express_route_circuit_authorizations_create_or_update", {
      ...authParams,
      body: { properties: { authorizationKey: "key-123" } },
    });
    expect(createdAuth.isError).toBeUndefined();
    const createdPeering = await server.callTool("express_route_circuit_peerings_create_or_update", {
      ...PEERING_PARAMS,
      body: { properties: { vlanId: 200 } },
    });
    expect(createdPeering.isError).toBeUndefined();
    expect((await server.callTool("express_route_circuit_authorizations_delete", authParams)).isError).toBeUndefined();
    expect((await server.callTool("express_route_circuit_peerings_delete", PEERING_PARAMS)).isError).toBeUndefined();
    expect(calls).toHaveLength(8);
  });

  test("table and stats tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/routeTablesSummary/primary")) {
        return json(ROUTES_SUMMARY);
      }
      if (url.pathname.includes("/routeTables/")) {
        return json(ROUTES_TABLE);
      }
      if (url.pathname.includes("/arpTables/")) {
        return json(ARP_TABLE);
      }
      return json(STATS);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deviceParams = { ...PEERING_PARAMS, devicePath: DEVICE_PATH };
    const arp = await server.callTool("express_route_circuits_list_arp_table", deviceParams);
    expect(arp.isError).toBeUndefined();
    const routes = await server.callTool("express_route_circuits_list_routes_table", deviceParams);
    expect(routes.isError).toBeUndefined();
    const summary = await server.callTool("express_route_circuits_list_routes_table_summary", deviceParams);
    expect(summary.isError).toBeUndefined();
    const peeringStats = await server.callTool("express_route_circuits_get_peering_stats", PEERING_PARAMS);
    expect(peeringStats.isError).toBeUndefined();
    const circuitStats = await server.callTool("express_route_circuits_get_stats", CIRCUIT_PARAMS);
    expect(circuitStats.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PEERING_PATH}/arpTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTables/${DEVICE_PATH}`,
      `${PEERING_PATH}/routeTablesSummary/${DEVICE_PATH}`,
      `${PEERING_PATH}/stats`,
      `${CIRCUIT_PATH}/stats`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
