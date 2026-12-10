import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const TABLE = "projects/p/instances/i/tables/t";

describe("SDK endpoint manifest", () => {
  test("covers all 27 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("DELETE /v2/{name}");
    expect(keys).toContain("PUT /v2/{name}");
    expect(keys).toContain("POST /v2/{parent}/backups:copy");
    expect(keys).toContain("POST /v2/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.includes("."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tablesGet encodes the resource name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE }));
    const client = new OrchidClient({ fetch, accessToken: "tok-123" });
    const result = await client.tablesGet({ name: TABLE, view: "FULL" });
    expect(result).toEqual({ name: TABLE });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://bigtableadmin.googleapis.com");
    expect(url.pathname).toBe("/v2/projects/p/instances/i/tables/t");
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("tablesCreate posts a JSON body and forwards the parent path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE }, 200));
    const client = createClient({ fetch, apiKey: "key-abc" });
    await client.tablesCreate({ parent: "projects/p/instances/i" }, { tableId: "t", table: {} });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tableId: "t", table: {} });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/p/instances/i/tables");
    expect(url.searchParams.get("key")).toBe("key-abc");
  });

  test("tablesDelete uses the DELETE verb and ignoreWarnings query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.tablesDelete({ name: TABLE, ignoreWarnings: true });
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/p/instances/i/tables/t");
    expect(url.searchParams.get("ignoreWarnings")).toBe("true");
  });

  test("backupsCopy hits the custom verb path with a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.backupsCopy(
      { parent: "projects/p/instances/i/clusters/c" },
      { backupId: "b2", sourceBackup: "projects/p/instances/i/clusters/c/backups/b1" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/projects/p/instances/i/clusters/c/backups:copy");
    expect(JSON.parse(calls[0]?.body ?? "{}").backupId).toBe("b2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ instances: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.instancesList({ parent: "projects/p" })).resolves.toEqual({ instances: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.clustersList({ parent: "projects/p/instances/i" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.tablesList({ parent: "projects/p/instances/i" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.locationsList({ name: "projects/p" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ name: "projects/p/operations", signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/v2/x", { pageSize: 5, filter: undefined }).toString()).toBe(
      "https://example.test/v2/x?pageSize=5"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.tablesGet({ name: TABLE })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tables_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE, granularity: "MILLIS" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tables_get");
    if (!tool) {
      throw new Error("tables_get tool missing");
    }
    const result = await tool.handler({ name: TABLE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"projects/p/instances/i/tables/t","granularity":"MILLIS"}');
    expect(calls).toHaveLength(1);
  });

  test("tables_set_iam_policy validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("tables_set_iam_policy", {
      resource: TABLE,
      body: { policy: { version: 1 } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 1 } });
    const invalid = await server.callTool("tables_set_iam_policy", { resource: "" });
    expect(invalid.isError).toBe(true);
  });

  test("app_profiles_create handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "app_profiles_create");
    if (!tool) {
      throw new Error("app_profiles_create tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/instances/i", appProfileId: "ap" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
    expect(server.name).toBe("apisguru-apis-googleapis.com-bigtableadmin-v2-openapi");
  });
});
