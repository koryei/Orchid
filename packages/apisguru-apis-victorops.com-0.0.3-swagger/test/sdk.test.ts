import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const OPERATION_COUNT = 72;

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(OPERATION_COUNT);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    expect(keys).toContain("GET /api-public/v1/alerts/{uuid}");
    expect(keys).toContain("PATCH /api-public/v1/incidents/ack");
    expect(keys).toContain("GET /api-reporting/v2/incidents");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTeams decodes a JSON array and sends auth headers", async () => {
    const teams = [{ name: "Ops", slug: "ops" }];
    const { fetch, calls } = mockFetch(() => json(teams));
    const client = new OrchidClient({ fetch, apiId: "id-1", apiKey: "key-1" });
    const result = await client.listTeams();
    expect(result).toEqual(teams);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.victorops.com/api-public/v1/team");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-VO-Api-Id")).toBe("id-1");
    expect(calls[0]?.headers.get("X-VO-Api-Key")).toBe("key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "alert" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.getAlert("abc/def 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api-public/v1/alerts/abc%2Fdef%201");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "/api-public/v1/team/{team}")).rejects.toThrow(
      "Missing path parameter: team"
    );
    expect(calls).toHaveLength(0);
  });

  test("JSON bodies are serialized for POST, PATCH and PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ incidentNumber: "42" }));
    const client = new OrchidClient({ fetch });
    await client.createIncident({ summary: "db down", details: "no conn", userName: "me", targets: [] });
    await client.ackIncidents({ userName: "me", incidentNames: ["42"] });
    await client.updateTeam("ops", { name: "Operations" });
    expect(calls.map((c) => c.method)).toEqual(["POST", "PATCH", "PUT"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      summary: "db down",
      details: "no conn",
      userName: "me",
      targets: [],
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/api-public/v1/team/ops");
  });

  test("query parameters are forwarded for reporting searches", async () => {
    const { fetch, calls } = mockFetch(() => json({ incidents: [], total: 0 }));
    const client = new OrchidClient({ fetch });
    await client.searchIncidentsV2({ limit: 5, offset: 0, currentPhase: "resolved", routingKey: "default" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api-reporting/v2/incidents");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("currentPhase")).toBe("resolved");
    expect(url.searchParams.get("routingKey")).toBe("default");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ name: "Ops" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTeams()).resolves.toEqual([{ name: "Ops" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTeam("ops")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTeams()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTeams({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api-public/v1/team")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" } });
    expect(() => client.authHeaders()).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(OPERATION_COUNT);
    expect(new Set(keys).size).toBe(OPERATION_COUNT);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("list_teams handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ name: "Ops", slug: "ops" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_teams");
    if (!tool) {
      throw new Error("list_teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"Ops\",\"slug\":\"ops\"}]");
  });

  test("get_team validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_team", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_team", { team: "ops" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("body tools forward the JSON payload to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ statuses: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reroute_incidents", {
      body: { userName: "me", reroutes: [{ incidentNumber: "1", targets: [] }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      userName: "me",
      reroutes: [{ incidentNumber: "1", targets: [] }],
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api-public/v1/incidents/reroute");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATION_COUNT);
  });
});
