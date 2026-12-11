import { describe, expect, it } from "bun:test";
import {
  ApiError,
  LogisticsClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const base = "http://logistics.example.test";

const dock = {
  id: "1a8bce3",
  name: "Centro de Distribuicao Principal",
  priority: 0,
  dockTimeFake: "1.00:00:00",
  timeFakeOverhead: "00:00:00",
  salesChannels: ["1", "2"],
  salesChannel: null,
  freightTableIds: ["11cc4b6"],
  wmsEndPoint: "",
  pickupStoreInfo: { isPickupStore: false, storeId: null, friendlyName: null, address: null, additionalInfo: null, dockId: null },
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once with an operationId", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(53);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /api/logistics/pvt/configuration/docks");
    expect(keys).toContain("POST /api/logistics/pvt/shipping/calculate");
    expect(keys).toContain(
      "GET /api/logistics-capacity/resources/carrier@{capacityType}@{shippingPolicyId}/time-frames",
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
  });
});

describe("LogisticsClient", () => {
  it("lists docks and sends the VTEX app credentials", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse([dock]));
    const client = createClient({ baseUrl: base, appKey: "key-1", appToken: "token-1", fetch });

    const docks = await client.byId<typeof dock[]>("all_docks");

    expect(docks).toHaveLength(1);
    expect(docks[0]?.id).toBe("1a8bce3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${base}/api/logistics/pvt/configuration/docks`);
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
  });

  it("interpolates path parameters and serializes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse([]));
    const client = createClient({ baseUrl: base, fetch });

    await client.byId("get_capacity_time_frames", {
      path: { capacityType: "skus_quantity", shippingPolicyId: "143e313" },
      query: { rangeStart: "2021-05-03", rangeEnd: "2021-05-04" },
    });

    expect(calls[0]?.url).toBe(
      `${base}/api/logistics-capacity/resources/carrier@skus_quantity@143e313/time-frames?rangeStart=2021-05-03&rangeEnd=2021-05-04`,
    );
  });

  it("posts a JSON body with the correct content type", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ baseUrl: base, fetch });

    await client.byId("create_update_holiday", {
      path: { holidayId: "1" },
      body: { name: "Natal", startDate: "2016-12-25" },
    });

    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(`${base}/api/logistics/pvt/configuration/holidays/1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Natal", startDate: "2016-12-25" });
  });

  it("returns typed JSON for inventory lookups", async () => {
    const payload = { skuId: "2390059", balance: [{ warehouseId: "1937054", totalQuantity: 101, reservedQuantity: 9, hasUnlimitedQuantity: false }] };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload));
    const client = createClient({ baseUrl: base, fetch });

    const inventory = await client.byId<{ skuId: string; balance: { totalQuantity: number }[] }>("inventory_by_sku", {
      path: { skuId: "2390059" },
    });

    expect(inventory.skuId).toBe("2390059");
    expect(inventory.balance[0]?.totalQuantity).toBe(101);
    expect(calls[0]?.url).toBe(`${base}/api/logistics/pvt/inventory/skus/2390059`);
  });

  it("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response(JSON.stringify({ message: "unavailable" }), { status: 503 }) : jsonResponse([dock]),
    );
    const client = createClient({ baseUrl: base, fetch, baseDelayMs: 1 });

    const docks = await client.byId<typeof dock[]>("all_docks");

    expect(docks).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } }) : jsonResponse(dock),
    );
    const client = createClient({ baseUrl: base, fetch, baseDelayMs: 1 });

    const result = await client.byId<typeof dock>("dock_by_id", { path: { dockId: "1a8bce3" } });

    expect(result.id).toBe("1a8bce3");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }),
    );
    const client = createClient({ baseUrl: base, fetch, baseDelayMs: 1 });

    const error = await client.byId("all_docks").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe("Unauthorized");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new LogisticsClient({ baseUrl: base, fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const error = await client.byId("all_holidays").catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs and path parameters", async () => {
    const ssrf = createClient({ baseUrl: "ftp://logistics.example.test" });
    const ssrfError = await ssrf.byId("all_docks").catch((err: unknown) => err);
    expect((ssrfError as Error).message).toContain("Unsupported protocol");

    const traversal = createClient({ baseUrl: base });
    const traversalError = await traversal
      .byId("dock_by_id", { path: { dockId: "../secrets" } })
      .catch((err: unknown) => err);
    expect((traversalError as Error).message).toContain("Unsafe path parameter");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and an executable handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(dock));
    const client = createClient({ baseUrl: base, fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("dock_by_id", { dockId: "1a8bce3" });

    expect(result).toEqual(dock);
    expect(calls[0]?.url).toBe(`${base}/api/logistics/pvt/configuration/docks/1a8bce3`);
  });

  it("deletes a warehouse through the MCP tool", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ baseUrl: base, fetch });

    const result = await callTool(client, "remove_warehouse", { warehouseId: "15bfc76" });

    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${base}/api/logistics/pvt/configuration/warehouses/15bfc76`);
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch });

    const error = await callTool(client, "create_update_holiday", { holidayId: "" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects a body that fails the operation refinement", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: base, fetch });

    const error = await callTool(client, "create_update_holiday", {
      holidayId: "1",
      body: { name: "Natal" },
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: base });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
