import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const OPERATION: JsonObject = { kind: "sql#operation", name: "op-1", status: "PENDING" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(58);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(58);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("includes representative operations", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /v1/flags");
    expect(keys).toContain("POST /v1/projects/{project}/instances/{instance}/restart");
    expect(keys).toContain("PUT /v1/projects/{project}/instances/{instance}/users");
    expect(keys).toContain("POST /v1/projects/{project}/instances/{instance}:generateEphemeralCert");
    expect(keys).toContain("GET /v1/projects/{project}/tiers");
  });
});

describe("OrchidClient", () => {
  test("listFlags issues GET /v1/flags and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "sql#flagsList", items: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listFlags({ databaseVersion: "MYSQL_8_0" });
    expect(result.kind).toBe("sql#flagsList");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sqladmin.googleapis.com");
    expect(url.pathname).toBe("/v1/flags");
    expect(url.searchParams.get("databaseVersion")).toBe("MYSQL_8_0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getInstance substitutes path parameters and sends bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "db1", state: "RUNNABLE" }));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const instance = await client.getInstance({ project: "proj one", instance: "db/1" });
    expect(instance.name).toBe("db1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/proj%20one/instances/db%2F1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("insertInstance serialises the request body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const body: JsonObject = { name: "db1", databaseVersion: "MYSQL_8_0" };
    const op = await client.insertInstance({ project: "p", body });
    expect(op.name).toBe("op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "db1", databaseVersion: "MYSQL_8_0" });
  });

  test("listInstances forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.listInstances({ project: "p", maxResults: 5, pageToken: "tok" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("key")).toBe("k");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsers({ project: "p", instance: "i" })).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.restartInstance({ project: "p", instance: "i" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTiers({ project: "p" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation({ project: "p", operation: "o" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.cancelOperation({ project: "p", operation: "o", signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/flags")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const missing = new OrchidClient({ fetch });
    return expect(missing.getInstance({ project: "p", instance: undefined as unknown as string })).rejects.toThrow(
      "Missing path parameter: instance"
    );
  });

  test("rejects CRLF header injection at construction time", () => {
    const { fetch } = mockFetch(() => json({}));
    expect(() => new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new OrchidClient({ fetch, headers: { "X-Test\r\nInjected": "v" } })).toThrow("Invalid header name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_tiers handler executes the SDK call with path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ tier: "db-custom-1-3840" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sql_tiers_list");
    if (!tool) {
      throw new Error("sql_tiers_list tool missing");
    }
    const result = await tool.handler({ project: "p" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ items: [{ tier: "db-custom-1-3840" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/tiers");
  });

  test("restart_instance tool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sql_instances_restart", { project: "p" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("sql_instances_restart", { project: "p", instance: "i" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update_user tool forwards query params and body", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sql_users_update", {
      project: "p",
      instance: "i",
      name: "u",
      host: "%",
      body: { password: "pw" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("name")).toBe("u");
    expect(url.searchParams.get("host")).toBe("%");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ password: "pw" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
