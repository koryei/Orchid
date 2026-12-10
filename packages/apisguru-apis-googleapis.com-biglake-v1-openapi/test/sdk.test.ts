import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const TABLE_NAME = "projects/p1/locations/us/catalogs/c1/databases/d1/tables/t1";
const PARENT = "projects/p1/locations/us";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:rename",
      "GET /v1/{parent}/catalogs",
      "POST /v1/{parent}/catalogs",
      "GET /v1/{parent}/databases",
      "POST /v1/{parent}/databases",
      "GET /v1/{parent}/tables",
      "POST /v1/{parent}/tables",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTable expands the resource name into the path and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE_NAME }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const table = await client.getTable(TABLE_NAME);
    expect(table.name).toBe(TABLE_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://biglake.googleapis.com/v1/${TABLE_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteTable uses the DELETE verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE_NAME }));
    const client = createClient({ fetch });
    await client.deleteTable(TABLE_NAME);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("patchTable sends the update mask and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE_NAME, etag: "abc" }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchTable(
      TABLE_NAME,
      { etag: "abc", type: "HIVE" },
      { updateMask: "etag" }
    );
    expect(result.etag).toBe("abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("etag");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ etag: "abc", type: "HIVE" });
  });

  test("renameTable posts to the :rename custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "renamed" }));
    const client = new OrchidClient({ fetch });
    await client.renameTable(TABLE_NAME, { newName: "renamed" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://biglake.googleapis.com/v1/${TABLE_NAME}:rename`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ newName: "renamed" });
  });

  test("listCatalogs forwards pagination and Google system parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ catalogs: [{ name: "c1" }], nextPageToken: "n" })
    );
    const client = new OrchidClient({ fetch, apiKey: "key-1" });
    const page = await client.listCatalogs(
      PARENT,
      { pageSize: 5, pageToken: "t" },
      { prettyPrint: true, fields: "catalogs" }
    );
    expect(page.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${PARENT}/catalogs`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("catalogs");
    expect(url.searchParams.get("key")).toBe("key-1");
  });

  test("createDatabase posts the body with the database id query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "db", type: "HIVE" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createDatabase(
      `${PARENT}/catalogs/c1`,
      { type: "HIVE", hiveOptions: { locationUri: "gs://bucket/db" } },
      { databaseId: "db" }
    );
    expect(created.type).toBe("HIVE");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("databaseId")).toBe("db");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      type: "HIVE",
      hiveOptions: { locationUri: "gs://bucket/db" },
    });
  });

  test("listTables supports the view filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ tables: [] }));
    const client = new OrchidClient({ fetch });
    await client.listTables(`${PARENT}/catalogs/c1/databases/d1`, { view: "FULL" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(url.pathname).toBe(`/v1/${PARENT}/catalogs/c1/databases/d1/tables`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ name: TABLE_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTable(TABLE_NAME)).resolves.toEqual({ name: TABLE_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTable(TABLE_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listCatalogs(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTable(TABLE_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTable(TABLE_NAME, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
  });

  test("rejects traversal segments in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTable("../etc/passwd")).rejects.toThrow("Invalid path segment");
  });

  test("rejects CRLF sequences in header values", async () => {
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getTable(TABLE_NAME)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_tables handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ tables: [{ name: TABLE_NAME }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_tables");
    if (!tool) {
      throw new Error("list_tables tool missing");
    }
    const result = await tool.handler({
      parent: `${PARENT}/catalogs/c1/databases/d1`,
      view: "BASIC",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ tables: [{ name: TABLE_NAME }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("BASIC");
  });

  test("get_table handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_table", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_table", { name: TABLE_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rename_table rejects unknown body properties", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "renamed" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rename_table", {
      name: TABLE_NAME,
      body: { newName: "renamed", extra: 1 },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("rename_table", {
      name: TABLE_NAME,
      body: { newName: "renamed" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
