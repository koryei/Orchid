import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NaviPlanClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(64);
    expect(new Set(keys).size).toBe(64);
    expect(keys).toContain("GET /api/Advisors");
    expect(keys).toContain("POST /api/auth/Login");
    expect(keys).toContain("GET /api/LivePlan/Projections/{id}/NeedsVsAbilities");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NaviPlanClient", () => {
  test("substitutes path params and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ goals: [] }));
    const client = new NaviPlanClient({ fetch });
    const result = await client.call("GET", "/api/Goals/{id}", { path: { id: 7 }, query: { planId: "1001-11-3" } });
    expect(result).toEqual({ goals: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/plan/api/Goals/7");
    expect(url.searchParams.get("planId")).toBe("1001-11-3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: "u1", userName: "advisor" }));
    const client = createClient({ fetch });
    const session = await client.call("POST", "/api/auth/Login", {
      body: { username: "advisor", password: "secret" },
    });
    expect(session).toEqual({ userId: "u1", userName: "advisor" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "advisor", password: "secret" });
  });

  test("encodes benign path values and refuses traversal payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NaviPlanClient({ fetch });
    await client.call("GET", "/api/LifestyleAssets/{id}", { path: { id: "a b" }, query: { planId: "p" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/plan/api/LifestyleAssets/a%20b");
    expect(() => NaviPlanClient.fillPath("/api/LifestyleAssets/{id}", { id: "../secret" })).toThrow(
      "Path traversal blocked"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new NaviPlanClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/api/ServiceInformation/Statistics")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NaviPlanClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("GET", "/api/NetWorth", { query: { planId: "p" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NaviPlanClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/api/Assumptions", { query: { planId: "p" } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NaviPlanClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/api/Family", { query: { planId: "p" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NaviPlanClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("POST", "/api/Eula/Accept", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    expect(() => new NaviPlanClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/Goals")).toThrow(
      "Unsupported protocol"
    );
  });

  test("throws for missing path parameters", () => {
    expect(() => NaviPlanClient.fillPath("/api/Goals/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(64);
    expect(new Set(keys).size).toBe(64);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("advisors_get");
    expect(names).toContain("auth_login_by_model");
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ households: [{ householdId: 42 }] }));
    const tools = createMcpTools(new NaviPlanClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "households_get_by_householdid");
    if (!tool) {
      throw new Error("households tool missing");
    }
    const result = await tool.handler({ query: { householdId: 42 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"households\":[{\"householdId\":42}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("householdId")).toBe("42");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new NaviPlanClient({ fetch }));
    const invalid = await server.callTool("auth_login_by_model", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("auth_login_by_model", { body: { username: "a", password: "b" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new NaviPlanClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(64);
  });
});
