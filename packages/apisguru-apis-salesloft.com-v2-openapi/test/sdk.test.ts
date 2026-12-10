import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParams } from "../src/mcp";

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

interface OpenApiDocument {
  paths?: Record<string, Record<string, unknown>>;
}

function specEndpoints(): string[] {
  const specPath = path.join(
    __dirname,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-salesloft.com-v2-openapi.json"
  );
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as OpenApiDocument;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [route, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (operations[method] && typeof operations[method] === "object") {
        keys.push(`${method.toUpperCase()} ${route}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(specEndpoints());
    expect(keys).toContain("GET /v2/people.json");
    expect(keys).toContain("POST /v2/people.json");
    expect(keys).toContain("DELETE /v2/webhook_subscriptions/{id}");
    expect(keys).toContain("PUT /v2/bulk_jobs/{id}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("pathParams", () => {
  test("extracts template placeholders", () => {
    expect(pathParams("/v2/bulk_jobs/{bulk_jobs_id}/job_data")).toEqual(["bulk_jobs_id"]);
    expect(pathParams("/v2/accounts/{id}.json")).toEqual(["id"]);
    expect(pathParams("/v2/me.json")).toEqual([]);
  });
});

describe("OrchidClient", () => {
  test("GET list request decodes JSON and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, name: "Alice" }]));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const people = await client.request<{ id: number; name: string }[]>("GET", "/v2/people.json", {
      query: { per_page: 10 },
    });
    expect(people).toEqual([{ id: 1, name: "Alice" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.salesloft.com");
    expect(url.pathname).toBe("/v2/people.json");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are substituted and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42 }));
    const client = createClient({ fetch });
    await client.request("GET", "/v2/accounts/{id}.json", { path: { id: 42 } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/accounts/42.json");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.request("GET", "/v2/accounts/{id}.json")).rejects.toThrow(
      "Missing required path parameter: id"
    );
    expect(calls).toHaveLength(0);
  });

  test("POST bodies are form-encoded including nested and repeated values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }));
    const client = new OrchidClient({ fetch });
    await client.request("POST", "/v2/people.json", {
      body: { first_name: "Ada", tags: ["a", "b"], custom_fields: { region: "eu" } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const params = new URLSearchParams(calls[0]?.body ?? "");
    expect(params.get("first_name")).toBe("Ada");
    expect(params.get("tags[0]")).toBe("a");
    expect(params.get("tags[1]")).toBe("b");
    expect(params.get("custom_fields[region]")).toBe("eu");
  });

  test("array query parameters are appended as repeated keys", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.request("GET", "/v2/accounts.json", { query: { ids: [1, 2, 3], domain: "" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("ids")).toEqual(["1", "2", "3"]);
    expect(url.searchParams.has("domain")).toBe(false);
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.request("DELETE", "/v2/accounts/{id}.json", { path: { id: 1 } })
    ).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/v2/me.json")).resolves.toEqual({ id: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/v2/me.json").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/v2/me.json")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/v2/me.json")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.request("GET", "/v2/me.json", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and keeps protocol-relative paths on the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/me.json")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl(
      "//evil.test/v2/me.json"
    );
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      headers: { "X-Test": "a\r\nInjected: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(client.request("GET", "/v2/me.json")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("unknown operations are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.request("GET", "/v2/nope.json")).rejects.toThrow("Unknown operation");
    await expect(client.call("nope")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("GET tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, name: "Ada" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/v2/me.json");
    if (!tool) {
      throw new Error("me tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":1,"name":"Ada"}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("path-parameterised tool validates input and forwards path values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 9 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_v2_accounts_id", { path: {} });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_v2_accounts_id", { path: { id: 9 } });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/accounts/9.json");
  });

  test("POST tool forwards form bodies and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: 5 }) : json({ error: "bad" }, 422)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("post_v2_notes", { body: { content: "hello" } });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.body).toBe("content=hello");
    const failed = await server.callTool("post_v2_notes", { body: { content: "hello" } });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("422:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
