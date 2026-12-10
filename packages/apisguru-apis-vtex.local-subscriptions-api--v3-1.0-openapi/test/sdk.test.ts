import { describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SubscriptionsApiError,
  SubscriptionsClient,
  SubscriptionsMcpServer,
  getMcpTool,
} from "../src/index";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface MockRoute {
  status?: number;
  payload?: unknown;
  raw?: string;
}

function createMockFetch(routes: MockRoute[]): { fetch: typeof fetch; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
    const route = routes[index] ?? {};
    index += 1;
    const status = route.status ?? 200;
    const text = route.raw ?? (route.payload === undefined ? "" : JSON.stringify(route.payload));
    return new Response(text, { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: mockFetch as typeof fetch, calls };
}

function clientWith(routes: MockRoute[]): { client: SubscriptionsClient; calls: CapturedRequest[] } {
  const mock = createMockFetch(routes);
  const client = new SubscriptionsClient({
    baseUrl: "https://store.vtexcommercestable.com.br",
    appKey: "test-app-key",
    appToken: "test-app-token",
    fetch: mock.fetch,
  });
  return { client, calls: mock.calls };
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /api/rns/pub/cycles");
    expect(keys).toContain("POST /api/rns/pub/cycles/{cycleId}/retry");
    expect(keys).toContain("PATCH /api/rns/pub/subscriptions/{id}/items/{itemId}");
    expect(keys).toContain("GET /api/rns/pub/subscriptions/{subscriptionId}/conversation-message");
    expect(keys).toContain("POST /api/rns/pvt/reports/{reportName}/documents");
    expect(keys).toContain("GET /api/rns/pvt/reports/{reportName}/documents/{documentId}");
    expect(keys).toContain("POST /api/rns/settings");
  });
});

describe("SubscriptionsClient over mock HTTP", () => {
  test("lists cycles with query filters, auth headers and pagination", async () => {
    const { client, calls } = clientWith([
      { payload: [{ id: "cycle-1", status: "SUCCESS", cycleCount: 2 }] },
    ]);
    const cycles = await client.listCycles({ query: { page: 2, size: 5, status: "SUCCESS" } });

    expect(cycles).toHaveLength(1);
    expect(cycles[0]?.id).toBe("cycle-1");
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://store.vtexcommercestable.com.br");
    expect(url.pathname).toBe("/api/rns/pub/cycles");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("size")).toBe("5");
    expect(url.searchParams.get("status")).toBe("SUCCESS");
    expect(call?.headers.get("X-VTEX-API-AppKey")).toBe("test-app-key");
    expect(call?.headers.get("X-VTEX-API-AppToken")).toBe("test-app-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and parses the cycle response", async () => {
    const { client, calls } = clientWith([{ payload: { id: "abc/123", isInRetry: true } }]);
    const cycle = await client.getCycle("abc/123");

    expect(cycle.id).toBe("abc/123");
    expect(cycle.isInRetry).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/rns/pub/cycles/abc%2F123");
  });

  test("creates a subscription with a JSON body", async () => {
    const { client, calls } = clientWith([
      { status: 201, payload: { id: "sub-1", status: "ACTIVE", cycleCount: 0 } },
    ]);
    const created = await client.createSubscription({
      body: {
        customerEmail: "shopper@example.com",
        items: [{ quantity: 1, skuId: "12" }],
        plan: { frequency: { interval: 1, periodicity: "MONTHLY" }, id: "store.subscription" },
        purchaseSettings: { paymentMethod: { paymentSystem: "4" }, salesChannel: "1" },
        shippingAddress: { addressId: "8109266555005", addressType: "residential" },
      },
    });

    expect(created.id).toBe("sub-1");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({
      customerEmail: "shopper@example.com",
      plan: { id: "store.subscription" },
    });
  });

  test("updates a subscription item with PATCH and both path parameters", async () => {
    const { client, calls } = clientWith([{ payload: { id: "sub-1" } }]);
    await client.updateSubscriptionItem("sub-1", "item-9", { body: { quantity: 3, isSkipped: true } });

    const call = calls[0];
    expect(call?.method).toBe("PATCH");
    expect(new URL(call?.url ?? "").pathname).toBe("/api/rns/pub/subscriptions/sub-1/items/item-9");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ quantity: 3, isSkipped: true });
  });

  test("removes an item and tolerates an empty response body", async () => {
    const { client, calls } = clientWith([{ status: 200, raw: "" }]);
    const result = await client.removeSubscriptionItem("sub-1", "item-9");

    expect(result).toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/rns/pub/subscriptions/sub-1/items/item-9");
  });

  test("generates a report with query parameters and returns the document response", async () => {
    const { client, calls } = clientWith([
      { payload: { id: "doc-1", finished: false, percentageProcessed: 0, zipped: true } },
    ]);
    const report = await client.generateReport("subscriptionsWithStatus", {
      query: { email: "receiver@email.com", beginDate: "2022-09-01", endDate: "2022-10-01" },
    });

    expect(report.id).toBe("doc-1");
    expect(report.zipped).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/rns/pvt/reports/subscriptionsWithStatus/documents");
    expect(url.searchParams.get("email")).toBe("receiver@email.com");
  });

  test("posts subscription settings and returns them back", async () => {
    const settings = {
      defaultSla: null,
      deliveryChannels: ["delivery"],
      executionHourInUtc: 9,
      isMultipleInstallmentsEnabledOnCreation: false,
      isMultipleInstallmentsEnabledOnUpdate: false,
      isUsingV3: true,
      manualPriceAllowed: false,
      onMigrationProcess: false,
      orderCustomDataAppId: null,
      postponeExpiration: false,
      randomIdGeneration: false,
      slaOption: "NONE",
      useItemPriceFromOriginalOrder: false,
      workflowVersion: "1.1",
    };
    const { client, calls } = clientWith([{ payload: settings }]);
    const edited = await client.editSettings({ body: settings });

    expect(edited.workflowVersion).toBe("1.1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/rns/settings");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ slaOption: "NONE", isUsingV3: true });
  });

  test("raises SubscriptionsApiError on non-2xx responses", async () => {
    const { client } = clientWith([{ status: 429, raw: '{"message":"rate limited"}' }]);
    let caught: SubscriptionsApiError | undefined;
    try {
      await client.getPlan("plan-1");
    } catch (error) {
      if (error instanceof SubscriptionsApiError) caught = error;
    }
    expect(caught).toBeInstanceOf(SubscriptionsApiError);
    expect(caught?.status).toBe(429);
    expect(caught?.body).toContain("rate limited");
  });

  test("aborts the request when the configured timeout elapses", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return;
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    }) as typeof fetch;
    const client = new SubscriptionsClient({ baseUrl: "https://vtex.local", timeoutMs: 5, fetch: hangingFetch });

    let aborted = false;
    try {
      await client.getSettings();
    } catch (error) {
      aborted = error instanceof Error && error.name === "AbortError";
    }
    expect(aborted).toBe(true);
  });
});

describe("MCP tools", () => {
  test("expose one tool per OpenAPI endpoint with unique names", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
  });

  test("handlers are wired to the SDK client through the MCP server", async () => {
    const mock = createMockFetch([
      { payload: { id: "sub-7", status: "ACTIVE", cycleCount: 1 } },
      { payload: [{ id: "plan-1" }] },
    ]);
    const server = new SubscriptionsMcpServer({
      baseUrl: "https://store.vtexcommercestable.com.br",
      fetch: mock.fetch,
    });

    const subscription = await server.callTool("get_subscription", { id: "sub-7" });
    expect(subscription.method).toBe("GET");
    expect(subscription.path).toBe("/api/rns/pub/subscriptions/{id}");
    expect((subscription.data as { id?: string }).id).toBe("sub-7");

    const plans = await server.callTool("list_plans", { page: 1, size: 15 });
    expect(Array.isArray(plans.data)).toBe(true);
    const url = new URL(mock.calls[1]?.url ?? "");
    expect(url.pathname).toBe("/api/rns/pvt/plans");
    expect(url.searchParams.get("size")).toBe("15");
  });

  test("strict Zod schemas reject unknown keys and missing required fields", () => {
    const getCycle = getMcpTool("get_cycle");
    expect(getCycle?.inputSchema.safeParse({ cycleId: "c-1" }).success).toBe(true);
    expect(getCycle?.inputSchema.safeParse({ cycleId: "c-1", extra: true }).success).toBe(false);
    expect(getCycle?.inputSchema.safeParse({}).success).toBe(false);

    const retry = getMcpTool("retry_cycle");
    expect(retry?.inputSchema.safeParse({ cycleId: 42 }).success).toBe(false);

    const listCycles = getMcpTool("list_cycles");
    expect(listCycles?.inputSchema.safeParse({ page: 1 }).success).toBe(true);
    expect(listCycles?.inputSchema.safeParse({ page: 0 }).success).toBe(false);
  });

  test("callTool rejects unknown tool names", async () => {
    const server = new SubscriptionsMcpServer({ fetch: createMockFetch([]).fetch });
    let message = "";
    try {
      await server.callTool("does_not_exist", {});
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("Unknown MCP tool");
  });

  test("server lists every tool for MCP discovery", () => {
    const server = new SubscriptionsMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    expect(listed.map((tool) => tool.name)).toContain("edit_settings");
  });
});
