import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
    expect(SDK_ENDPOINTS).toHaveLength(72);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(72);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /markets/this");
    expect(keys).toContain("POST /stripe-gateway/user/{userId}/cards/{cardId}");
  });
});

describe("OrchidClient", () => {
  test("getMarket hits /markets/this and sends basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ marketplaceId: "m1" }));
    const client = new OrchidClient({ fetch, username: "key", password: "" });
    const market = await client.getMarket();
    expect(market).toEqual({ marketplaceId: "m1" });
    expect(calls[0]?.url).toBe("https://market.openchannel.io/v2/markets/this");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("key:")}`);
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ appId: "a1" }));
    const client = createClient({ fetch });
    await client.getApp("app id/1", { trackViews: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/apps/app%20id%2F1");
    expect(url.searchParams.get("trackViews")).toBe("true");
  });

  test("required query parameters reach list endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, list: [] }));
    const client = new OrchidClient({ fetch });
    await client.getStatsTotal({ fields: "downloads,views", start: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/stats/total");
    expect(url.searchParams.get("fields")).toBe("downloads,views");
    expect(url.searchParams.get("start")).toBe("1");
  });

  test("DELETE operations send the app id and developer id", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.removeApp("a1", "d1")).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v2/apps/a1");
    expect(url.searchParams.get("developerId")).toBe("d1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ userId: "u1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUser("u1")).resolves.toEqual({ userId: "u1" });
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
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listReviews()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listFiles()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listUsers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => ok.call("GET", "/apps/{appId}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(72);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(72);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every SDK endpoint has a matching MCP tool", () => {
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("get_market handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ marketplaceId: "m1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_market");
    if (!tool) {
      throw new Error("get_market tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"marketplaceId":"m1"}');
  });

  test("path-scoped tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_user", { path: {}, query: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user", { path: { userId: "u1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/users/u1");
  });

  test("upload_file tool posts multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ fileId: "f1", name: "note.txt", size: 5 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upload_file", {
      fileContent: "hello",
      fileName: "note.txt",
      isPrivate: true,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v2/files");
    expect(url.searchParams.get("isPrivate")).toBe("true");
    expect(result.content[0]?.text).toContain('"fileId":"f1"');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(72);
  });
});
