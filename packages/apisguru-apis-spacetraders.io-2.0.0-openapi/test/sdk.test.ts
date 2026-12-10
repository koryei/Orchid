import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const EVERY_ENDPOINT: readonly (readonly [string, string])[] = [
  ["GET", "/factions"],
  ["GET", "/factions/{factionSymbol}"],
  ["GET", "/my/agent"],
  ["GET", "/my/contracts"],
  ["GET", "/my/contracts/{contractId}"],
  ["POST", "/my/contracts/{contractId}/accept"],
  ["POST", "/my/contracts/{contractId}/deliver"],
  ["POST", "/my/contracts/{contractId}/fulfill"],
  ["GET", "/my/ships"],
  ["POST", "/my/ships"],
  ["GET", "/my/ships/{shipSymbol}"],
  ["GET", "/my/ships/{shipSymbol}/cargo"],
  ["POST", "/my/ships/{shipSymbol}/chart"],
  ["GET", "/my/ships/{shipSymbol}/cooldown"],
  ["POST", "/my/ships/{shipSymbol}/dock"],
  ["POST", "/my/ships/{shipSymbol}/extract"],
  ["POST", "/my/ships/{shipSymbol}/jettison"],
  ["POST", "/my/ships/{shipSymbol}/jump"],
  ["GET", "/my/ships/{shipSymbol}/nav"],
  ["PATCH", "/my/ships/{shipSymbol}/nav"],
  ["POST", "/my/ships/{shipSymbol}/navigate"],
  ["POST", "/my/ships/{shipSymbol}/orbit"],
  ["POST", "/my/ships/{shipSymbol}/purchase"],
  ["POST", "/my/ships/{shipSymbol}/refine"],
  ["POST", "/my/ships/{shipSymbol}/refuel"],
  ["POST", "/my/ships/{shipSymbol}/scan/ships"],
  ["POST", "/my/ships/{shipSymbol}/scan/systems"],
  ["POST", "/my/ships/{shipSymbol}/scan/waypoints"],
  ["POST", "/my/ships/{shipSymbol}/sell"],
  ["POST", "/my/ships/{shipSymbol}/survey"],
  ["POST", "/my/ships/{shipSymbol}/transfer"],
  ["POST", "/my/ships/{shipSymbol}/warp"],
  ["POST", "/register"],
  ["GET", "/systems"],
  ["GET", "/systems/{systemSymbol}"],
  ["GET", "/systems/{systemSymbol}/waypoints"],
  ["GET", "/systems/{systemSymbol}/waypoints/{waypointSymbol}"],
  ["GET", "/systems/{systemSymbol}/waypoints/{waypointSymbol}/jump-gate"],
  ["GET", "/systems/{systemSymbol}/waypoints/{waypointSymbol}/market"],
  ["GET", "/systems/{systemSymbol}/waypoints/{waypointSymbol}/shipyard"],
];

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(EVERY_ENDPOINT.map(([method, path]) => `${method} ${path}`));
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMyAgent sends the bearer token and decodes the envelope", async () => {
    const agent = { accountId: "a1", symbol: "BADGER", headquarters: "X1-OE-A", credits: 100_000 };
    const { fetch, calls } = mockFetch(() => json({ data: agent }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const result = await client.getMyAgent();
    expect(result.data).toEqual(agent);
    expect(calls[0]?.url).toBe("https://api.spacetraders.io/v2/my/agent");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and pagination is forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], meta: { total: 0, page: 2, limit: 10 } }));
    const client = createClient({ fetch });
    const page = await client.getSystemWaypoints("X1/OE", { page: 2, limit: 10 });
    expect(page.meta).toEqual({ total: 0, page: 2, limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/systems/X1%2FOE/waypoints");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("POST bodies are serialized as JSON with a content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { cargo: { capacity: 40, units: 0, inventory: [] } } }));
    const client = new OrchidClient({ fetch });
    await client.jettison("BADGER-1", { symbol: "IRON_ORE", units: 5 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.spacetraders.io/v2/my/ships/BADGER-1/jettison");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ symbol: "IRON_ORE", units: 5 });
  });

  test("PATCH nav uses the PATCH verb with a flight mode body", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { flightMode: "BURN" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchShipNav("BADGER-1", { flightMode: "BURN" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ flightMode: "BURN" });
    expect(result.data.flightMode).toBe("BURN");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getMyShip("")).rejects.toThrow("Missing path parameter: shipSymbol");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ data: [], meta: { total: 0, page: 1, limit: 10 } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.getSystems();
    expect(page.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFactions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMyShips()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSystems()).rejects.toThrow("Malformed JSON response");
  });

  test("204 no-content responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getShipCooldown("BADGER-1")).resolves.toBeUndefined();
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMyAgent({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/systems")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getMyAgent()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EVERY_ENDPOINT.map(([method, path]) => `${method} ${path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_my_agent handler executes the SDK call", async () => {
    const agent = { accountId: "a1", symbol: "BADGER", headquarters: "X1-OE-A", credits: 5 };
    const { fetch } = mockFetch(() => json({ data: agent }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_my_agent");
    if (!tool) {
      throw new Error("get_my_agent tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data).toEqual(agent);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_my_ship", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_my_ship", { shipSymbol: "BADGER-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler rejects inputs violating its schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    for (const tool of server.tools) {
      const result = await tool.handler({ bogus: true });
      expect(result.isError).toBe(true);
    }
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EVERY_ENDPOINT.length);
  });
});
