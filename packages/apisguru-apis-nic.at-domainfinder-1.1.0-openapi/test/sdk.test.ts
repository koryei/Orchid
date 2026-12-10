import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DomainfinderApiError,
  DomainfinderClient,
  SDK_ENDPOINTS,
  createClient,
  toSuggestionList,
  type FetchLike,
} from "../src/client";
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
    const url = new URL(input);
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
  test("covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/v1/suggest",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getApiV1Suggest");
  });
});

describe("DomainfinderClient", () => {
  test("getSuggestions sends the term query and decodes the suggestion list", async () => {
    const { fetch, calls } = mockFetch(() => json(["mynewdomain.at", "newdomain.at"]));
    const client = new DomainfinderClient({ fetch });
    const suggestions = await client.getSuggestions({ term: "mydomain" });
    expect(suggestions).toEqual(["mynewdomain.at", "newdomain.at"]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://domainfinder.nic.at");
    expect(url.pathname).toBe("/api/v1/suggest");
    expect(url.searchParams.get("term")).toBe("mydomain");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("accept")).toBe("application/json");
  });

  test("uses the documented default base URL and trims custom trailing slashes", () => {
    expect(DEFAULT_BASE_URL).toBe("https://domainfinder.nic.at");
    const client = createClient({ baseUrl: "https://example.test/proxy/" });
    const url = client.buildUrl("/api/v1/suggest", { term: "orchid.at", extra: undefined });
    expect(url.toString()).toBe("https://example.test/proxy/api/v1/suggest?term=orchid.at");
  });

  test("normalizes object-shaped payloads into a flat suggestion list", async () => {
    const { fetch } = mockFetch(() => json({ suggestions: ["a.at", "b.at"], note: "ok" }));
    const client = new DomainfinderClient({ fetch });
    await expect(client.getSuggestions({ term: "a" })).resolves.toEqual(["a.at", "b.at"]);
    expect(toSuggestionList(null)).toEqual([]);
    expect(toSuggestionList(["x.at", 7, "y.at"])).toEqual(["x.at", "y.at"]);
  });

  test("surfaces DomainfinderApiError with status, body and Retry-After", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "rate limited" }, 429, { "Retry-After": "2" })
    );
    const client = new DomainfinderClient({ fetch });
    const error = await client.getSuggestions({ term: "mydomain" }).catch((err: unknown) => err);
    expect(error instanceof DomainfinderApiError).toBe(true);
    if (error instanceof DomainfinderApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "rate limited" });
      expect(error.retryAfterMs).toBe(2000);
    }
    expect(calls).toHaveLength(1);
  });

  test("aborts a request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DomainfinderClient({ fetch: fetchImpl });
    await expect(
      client.getSuggestions({ term: "mydomain" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out slow requests", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new DomainfinderClient({ fetch: fetchImpl });
    await expect(client.getSuggestions({ term: "mydomain" }, { timeoutMs: 5 })).rejects.toThrow(
      "timed out"
    );
  });

  test("forwards custom headers and serializes JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new DomainfinderClient({ fetch, headers: { "x-trace": "abc" } });
    const payload = await client.send("POST", "/api/v1/suggest", {
      query: { term: "mydomain" },
      body: { term: "mydomain" },
      options: { headers: { "x-request": "2" } },
    });
    expect(payload).toEqual({ ok: true });
    expect(calls[0]?.headers.get("x-trace")).toBe("abc");
    expect(calls[0]?.headers.get("x-request")).toBe("2");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.method).toBe("POST");
  });

  test("returns plain text payloads without failing", async () => {
    const { fetch, calls } = mockFetch(() => new Response("plain", { status: 200 }));
    const client = new DomainfinderClient({ fetch });
    await expect(client.send("GET", "/api/v1/suggest")).resolves.toBe("plain");
    expect(calls).toHaveLength(1);
  });

  test("treats an empty body as a null payload", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 204 }));
    const client = new DomainfinderClient({ fetch });
    await expect(client.send("GET", "/api/v1/suggest")).resolves.toBeNull();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_domain_suggestions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(["orchid.at"]));
    const tools = createMcpTools(new DomainfinderClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_domain_suggestions");
    if (!tool) {
      throw new Error("get_domain_suggestions tool missing");
    }
    const result = await tool.handler({ term: "orchid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"orchid.at\"]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("term")).toBe("orchid");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new DomainfinderClient({ fetch }));
    const invalid = await server.callTool("get_domain_suggestions", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_domain_suggestions", { term: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_domain_suggestions", { term: "mydomain" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new DomainfinderClient({ fetch: mockFetch(() => json([])).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nic.at-domainfinder-1.1.0-openapi");
    expect(server.version).toBe("1.1.0");
  });
});
