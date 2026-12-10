import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CenitClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(40);
    expect(keys).toContain("GET /setup/connection");
    expect(keys).toContain("POST /setup/connection");
    expect(keys).toContain("GET /setup/connection/{id}");
    expect(keys).toContain("DELETE /setup/connection/{id}");
    expect(keys).toContain("GET /setup/data_type/");
    expect(keys).toContain("DELETE /setup/webhook/{id}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("CenitClient", () => {
  test("list sends GET to the collection path with auth headers", async () => {
    const payload = [{ id: "1", name: "prod", url: "https://example.test" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CenitClient({ fetch, apiKey: "key-1", apiToken: "token-1" });
    const result = await client.resource("connection").list();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://cenit.io/api/v1/setup/connection");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-User-Access-Key")).toBe("key-1");
    expect(calls[0]?.headers.get("X-User-Access-Token")).toBe("token-1");
  });

  test("create posts a JSON body and returns the created resource", async () => {
    const created = { id: "42", name: "sandbox" };
    const { fetch, calls } = mockFetch(() => json(created));
    const client = createClient({ fetch });
    const result = await client.resource("namespace").create({ name: "sandbox" });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://cenit.io/api/v1/setup/namespace/");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "sandbox" });
  });

  test("get and delete encode the id into the item path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response("", { status: 200 }) : json({ id: "a b/c" })
    );
    const client = new CenitClient({ fetch });
    const resource = client.resource("data_type");
    const fetched = await resource.get("a b/c");
    expect(fetched).toEqual({ id: "a b/c" });
    const removed = await resource.remove("a b/c");
    expect(removed).toBeUndefined();
    expect(calls[0]?.url).toBe("https://cenit.io/api/v1/setup/data_type/a%20b%2Fc");
    expect(calls[1]?.url).toBe("https://cenit.io/api/v1/setup/data_type/a%20b%2Fc");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("forwards pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new CenitClient({ fetch });
    await client.resource("flow").list({ query: { limit: 5, skip: 10 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/setup/flow/");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("skip")).toBe("10");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "1" }])
    );
    const client = new CenitClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resource("scheduler").list()).resolves.toEqual([{ id: "1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CenitClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resource("webhook").list().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new CenitClient({ fetch, maxRetries: 3 });
    await expect(client.resource("observer").get("1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CenitClient({ fetch, maxRetries: 0 });
    await expect(client.resource("schema").list()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CenitClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.resource("translator").list({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new CenitClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/setup/flow")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new CenitClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.resource("flow").list()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /setup/connection");
    expect(keys).toContain("POST /setup/namespace/");
    expect(keys).toContain("DELETE /setup/schema/{id}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: "1", name: "prod" }]));
    const tools = createMcpTools(new CenitClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_connection");
    if (!tool) {
      throw new Error("list_connection tool missing");
    }
    const result = await tool.handler({ limit: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":"1","name":"prod"}]');
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new CenitClient({ fetch }));
    const invalid = await server.callTool("get_webhook", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_webhook", { id: "7" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create and delete handlers reach the API", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ id: "9" })
    );
    const server = createMcpServer(new CenitClient({ fetch }));
    const created = await server.callTool("create_flow", { body: { name: "sync", active: true } });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe('{"id":"9"}');
    const deleted = await server.callTool("delete_flow", { id: "9" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe('{"deleted":"9"}');
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new CenitClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(40);
  });

  test("invalid create payloads are rejected by the strict schema", async () => {
    const server = createMcpServer(new CenitClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("create_translator", { body: { style: "Python" } });
    expect(result.isError).toBe(true);
  });
});
