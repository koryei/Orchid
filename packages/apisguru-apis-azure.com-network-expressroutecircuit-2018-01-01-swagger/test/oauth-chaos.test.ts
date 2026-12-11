import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, ExpressRouteCircuitClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { TokenProvider } from "../src/secure";
import { ChaosServer } from "./chaos-server";

const server = new ChaosServer();
const REF = { subscriptionId: "sub", resourceGroupName: "rg", circuitName: "er1" };

beforeAll(() => {
  server.start();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

describe("chaos: OAuth refresh races", () => {
  function provider(delayMs: number): TokenProvider {
    return new TokenProvider({
      refresh: async () => {
        const response = await fetch(`${server.baseUrl}/oauth/token`, { method: "POST" });
        const payload = (await response.json()) as { access_token: string };
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return payload.access_token;
      },
    });
  }

  test("32 concurrent callers trigger exactly one token endpoint hit", async () => {
    server.scriptScenarios([{ kind: "oauth", token: "token-a", delayMs: 25 }]);
    const tokenProvider = provider(25);
    const tokens = await Promise.all(Array.from({ length: 32 }, () => tokenProvider.getToken()));
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-a");
    expect(server.refreshHits).toBe(1);
    expect(server.maxActiveRefreshes).toBe(1);
    expect(tokenProvider.refreshes).toBe(1);
  });

  test("invalidate during an in-flight refresh abandons the stale token", async () => {
    server.scriptScenarios([
      { kind: "oauth", token: "stale", delayMs: 40 },
      { kind: "oauth", token: "fresh", delayMs: 1 },
    ]);
    const tokenProvider = provider(40);
    const pending = tokenProvider.getToken();
    tokenProvider.invalidate();
    await pending;
    expect(await tokenProvider.getToken()).toBe("fresh");
    expect(tokenProvider.cached).toBe("fresh");
    expect(server.refreshHits).toBe(2);
  });

  test("a rejected refresh clears the slot and the next caller retries", async () => {
    let attempts = 0;
    const tokenProvider = new TokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint 503");
        }
        return "recovered";
      },
    });
    await expect(tokenProvider.getToken()).rejects.toThrow("token endpoint 503");
    expect(await tokenProvider.getToken()).toBe("recovered");
    expect(attempts).toBe(2);
    expect(tokenProvider.refreshes).toBe(2);
  });

  test("concurrent callers all observe the same failure", async () => {
    const tokenProvider = new TokenProvider({
      refresh: async () => {
        throw new Error("boom");
      },
    });
    const results = await Promise.allSettled([
      tokenProvider.getToken(),
      tokenProvider.getToken(),
      tokenProvider.getToken(),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(tokenProvider.refreshes).toBe(1);
    expect(tokenProvider.cached).toBeUndefined();
  });

  test("cached tokens never hit the token endpoint again", async () => {
    server.scriptScenarios([{ kind: "oauth", token: "token-b", delayMs: 1 }]);
    const tokenProvider = provider(1);
    expect(await tokenProvider.getToken()).toBe("token-b");
    expect(await tokenProvider.getToken()).toBe("token-b");
    expect(server.refreshHits).toBe(1);
  });

  test("invalidate is idempotent and forces a fresh single flight", async () => {
    server.scriptScenarios([
      { kind: "oauth", token: "one", delayMs: 1 },
      { kind: "oauth", token: "two", delayMs: 1 },
    ]);
    const tokenProvider = provider(1);
    expect(await tokenProvider.getToken()).toBe("one");
    tokenProvider.invalidate();
    tokenProvider.invalidate();
    const refreshed = await Promise.all([tokenProvider.getToken(), tokenProvider.getToken()]);
    expect(new Set(refreshed).size).toBe(1);
    expect(refreshed[0]).toBe("two");
    expect(server.refreshHits).toBe(2);
  });
});

describe("chaos: MCP server under hostile upstream", () => {
  function serverFor(maxRetries = 0): ReturnType<typeof createMcpServer> {
    return createMcpServer(
      new ExpressRouteCircuitClient({ baseUrl: server.baseUrl, maxRetries, baseDelayMs: 1, timeoutMs: 500 })
    );
  }

  test("MCP get reports a 503 as an error result with the status prefix", async () => {
    server.scriptScenarios([], { kind: "status", status: 503 });
    const result = await serverFor().callTool("express_route_circuits_get", REF);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP list retries a 429 and then returns data", async () => {
    server.scriptScenarios([
      { kind: "status", status: 429, headers: { "Retry-After": "1" } },
      { kind: "ok", body: { value: [{ name: "er1" }] } },
    ]);
    const result = await serverFor(1).callTool("express_route_circuits_list_all", { subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "er1" }] }));
  });

  test("MCP delete serializes an empty 204 body as null", async () => {
    server.scriptScenarios([{ kind: "empty", status: 204 }]);
    const result = await serverFor().callTool("express_route_circuits_delete", REF);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("MCP rejects malformed JSON from upstream as an error result", async () => {
    server.scriptScenarios([{ kind: "malformed" }]);
    const result = await serverFor().callTool("express_route_circuits_get_stats", REF);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("MCP input validation rejects unknown keys before dispatch", async () => {
    const result = await serverFor().callTool("express_route_circuits_get", { ...REF, extra: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(server.requests).toHaveLength(0);
  });

  test("MCP create forwards the JSON body to the upstream", async () => {
    server.scriptScenarios([{ kind: "ok", body: { name: "er1" }, status: 201 }]);
    const result = await serverFor().callTool("express_route_circuits_create_or_update", {
      ...REF,
      body: { location: "brazilsouth", sku: { tier: "Premium", family: "MeteredData" } },
    });
    expect(result.isError).toBeUndefined();
    const request = server.requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers["content-type"]).toBe("application/json");
    const sent = JSON.parse(request?.body ?? "{}") as { location?: string };
    expect(sent.location).toBe("brazilsouth");
  });
});

describe("chaos: every declared endpoint survives a stateful outage sequence", () => {
  const CASES: { endpoint: string; dispatch: (c: ExpressRouteCircuitClient) => Promise<unknown> }[] = [
    { endpoint: "get", dispatch: (c) => c.expressRouteCircuitsGet(REF) },
    { endpoint: "list", dispatch: (c) => c.expressRouteCircuitsList("sub", "rg") },
    { endpoint: "list-all", dispatch: (c) => c.expressRouteCircuitsListAll("sub") },
    { endpoint: "providers-list", dispatch: (c) => c.expressRouteServiceProvidersList("sub") },
    { endpoint: "create-or-update", dispatch: (c) => c.expressRouteCircuitsCreateOrUpdate(REF, { location: "br" }) },
    { endpoint: "update-tags", dispatch: (c) => c.expressRouteCircuitsUpdateTags(REF, { tags: { a: "b" } }) },
    { endpoint: "delete", dispatch: (c) => c.expressRouteCircuitsDelete(REF) },
    { endpoint: "auth-list", dispatch: (c) => c.expressRouteCircuitAuthorizationsList(REF) },
    { endpoint: "auth-get", dispatch: (c) => c.expressRouteCircuitAuthorizationsGet({ ...REF, authorizationName: "a1" }) },
    {
      endpoint: "auth-create",
      dispatch: (c) => c.expressRouteCircuitAuthorizationsCreateOrUpdate({ ...REF, authorizationName: "a1" }, {}),
    },
    {
      endpoint: "auth-delete",
      dispatch: (c) => c.expressRouteCircuitAuthorizationsDelete({ ...REF, authorizationName: "a1" }),
    },
    { endpoint: "peering-list", dispatch: (c) => c.expressRouteCircuitPeeringsList(REF) },
    { endpoint: "peering-get", dispatch: (c) => c.expressRouteCircuitPeeringsGet({ ...REF, peeringName: "p1" }) },
    {
      endpoint: "peering-create",
      dispatch: (c) => c.expressRouteCircuitPeeringsCreateOrUpdate({ ...REF, peeringName: "p1" }, {}),
    },
    { endpoint: "peering-delete", dispatch: (c) => c.expressRouteCircuitPeeringsDelete({ ...REF, peeringName: "p1" }) },
    {
      endpoint: "arp-table",
      dispatch: (c) => c.expressRouteCircuitsListArpTable({ ...REF, peeringName: "p1", devicePath: "primary" }),
    },
    {
      endpoint: "routes-table",
      dispatch: (c) => c.expressRouteCircuitsListRoutesTable({ ...REF, peeringName: "p1", devicePath: "primary" }),
    },
    {
      endpoint: "routes-summary",
      dispatch: (c) => c.expressRouteCircuitsListRoutesTableSummary({ ...REF, peeringName: "p1", devicePath: "primary" }),
    },
    {
      endpoint: "peering-stats",
      dispatch: (c) => c.expressRouteCircuitsGetPeeringStats({ ...REF, peeringName: "p1" }),
    },
    { endpoint: "stats", dispatch: (c) => c.expressRouteCircuitsGetStats(REF) },
  ];

  const SUCCESS: Record<string, unknown> = {
    get: { name: "er1" },
    list: { value: [] },
    "list-all": { value: [] },
    "providers-list": { value: [] },
    "create-or-update": { name: "er1" },
    "update-tags": { name: "er1" },
    delete: undefined,
    "auth-list": { value: [] },
    "auth-get": { name: "a1" },
    "auth-create": { name: "a1" },
    "auth-delete": undefined,
    "peering-list": { value: [] },
    "peering-get": { name: "p1" },
    "peering-create": { name: "p1" },
    "peering-delete": undefined,
    "arp-table": { value: [] },
    "routes-table": { value: [] },
    "routes-summary": { value: [] },
    "peering-stats": { primarybytesIn: 1 },
    stats: { primarybytesIn: 1 },
  };

  test("the case table covers 100% of SDK_ENDPOINTS", () => {
    expect(CASES).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(CASES.map((entry) => entry.endpoint)).size).toBe(SDK_ENDPOINTS.length);
    expect(CASES.length).toBe(20);
  });

  for (const entry of CASES) {
    test(`${entry.endpoint}: 429 -> 503 -> success sequence`, async () => {
      const body = SUCCESS[entry.endpoint];
      server.scriptScenarios([
        { kind: "status", status: 429, headers: { "Retry-After": "1" } },
        { kind: "status", status: 503 },
        body === undefined ? { kind: "empty", status: 204 } : { kind: "ok", body },
      ]);
      const result = await entry.dispatch(
        new ExpressRouteCircuitClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 2000 })
      );
      expect(result).toEqual(body);
      expect(server.requests).toHaveLength(3);
    });
  }

  test("every MCP tool is present in the catalogue with a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});
