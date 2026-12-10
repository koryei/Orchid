import { describe, expect, test } from "bun:test";
import { EdrvApiError, EdrvClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import type { JsonValue } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: JsonValue, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): EdrvClient {
  return new EdrvClient({
    baseUrl: "https://api.edrv.io",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("EdrvClient", () => {
  test("getChargeStations issues an authenticated GET with query filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ id: "cs-1" }]));
    const client = makeClient(fetch);
    const result = await client.getChargeStations({ online: true, paginate_limit: 5, "createdAt[$gte]": "2024-01-01T00:00:00Z" });
    expect(result).toEqual([{ id: "cs-1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/chargestations?online=true&paginate_limit=5&createdAt%5B%24gte%5D=2024-01-01T00%3A00%3A00Z");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("postChargeStations sends a JSON body and returns the created station", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { ok: true, chargestation: { id: "cs-2" } }));
    const client = makeClient(fetch);
    const created = await client.postChargeStations({ model: "AC-22", public: true });
    expect(created).toEqual({ ok: true, chargestation: { id: "cs-2" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ model: "AC-22", public: true });
  });

  test("patchChargeStation interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    const result = await client.patchChargeStation("cs-1", { manufacturer: "eDRV" });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/chargestations/cs-1");
  });

  test("deleteChargeStation tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteChargeStation("cs-9")).resolves.toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/chargestations/cs-9");
  });

  test("getRealtime forwards the websocket subprotocol header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.getRealtime("jwt.payload.sig");
    expect(calls[0]?.headers.get("sec-websocket-protocol")).toBe("jwt.payload.sig");
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/realtime");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.getVehicles();
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "1" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.getTokens();
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces an EdrvApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(400, { message: "Bad request" }));
    const client = makeClient(fetch);
    const err = await client.getDrivers().catch((error: unknown) => error);
    expect(err instanceof EdrvApiError).toBe(true);
    const apiError = err as EdrvApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toEqual({ message: "Bad request" });
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    let counter = 0;
    const client = new EdrvClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOrganizations();
    await client.getLocations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("postCharge stops a vehicle charge with the validated action body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    await client.postCharge("veh-1", { action: "STOP" });
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/vehicles/veh-1/charge");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ action: "STOP" });
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id: "drv 1" }, { include_tokens: true, missing: undefined });
    expect(url).toBe("https://api.edrv.io/v1/drivers/drv%201?include_tokens=true");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.edrv.io", "/v1/drivers/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/drivers")).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl("https://api.edrv.io", "/v1/drivers", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_drivers handler reaches the SDK client with pagination", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true, result: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_drivers", { active: true, paginate_limit: 10 }, client);
    expect(result).toEqual({ ok: true, result: [] });
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/drivers?paginate_limit=10&active=true");
  });

  test("get_driver handler keeps the path id out of the query string", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch);
    await callMcpTool("get_driver", { id: "drv-1", include_tokens: true }, client);
    expect(calls[0]?.url).toBe("https://api.edrv.io/v1/drivers/drv-1?include_tokens=true");
  });

  test("post_tokens handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { ok: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "post_tokens",
      { body: { active: true, channel: "physical", driver: "drv-1", physicalId: "ABC123" } },
      client
    );
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ active: true, channel: "physical", driver: "drv-1", physicalId: "ABC123" });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_transaction_cost");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "tx-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "tx-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("get_realtime handler maps the snake_case argument to the header", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("get_realtime", { sec_websocket_protocol: "jwt" }, client);
    expect(calls[0]?.headers.get("sec-websocket-protocol")).toBe("jwt");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("SDK_ENDPOINTS covers every documented resource group", () => {
    const paths = new Set(SDK_ENDPOINTS.map((ep) => ep.path));
    for (const expected of ["/v1/chargestations", "/v1/commands", "/v1/connectors", "/v1/drivers", "/v1/locations", "/v1/organizations", "/v1/realtime", "/v1/reservations", "/v1/tokens", "/v1/transactions", "/v1/vehicles"]) {
      expect(paths.has(expected)).toBe(true);
    }
  });
});
