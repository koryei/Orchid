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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1alpha1/tables",
      "GET /v1alpha1/workspaces",
      "DELETE /v1alpha1/{name}",
      "GET /v1alpha1/{name}",
      "PATCH /v1alpha1/{name}",
      "GET /v1alpha1/{parent}/rows",
      "POST /v1alpha1/{parent}/rows",
      "POST /v1alpha1/{parent}/rows:batchCreate",
      "POST /v1alpha1/{parent}/rows:batchDelete",
      "POST /v1alpha1/{parent}/rows:batchUpdate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listTables forwards paging and Google system parameters", async () => {
    const payload = { tables: [{ name: "tables/t1", displayName: "Todos" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listTables({ pageSize: 20, pageToken: "tok", orderBy: "createTime", prettyPrint: true });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://area120tables.googleapis.com");
    expect(url.pathname).toBe("/v1alpha1/tables");
    expect(url.searchParams.get("pageSize")).toBe("20");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("orderBy")).toBe("createTime");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("listWorkspaces omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspaces: [] }));
    const client = createClient({ fetch });
    await client.listWorkspaces({});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/workspaces");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getWorkspace expands the {name} path parameter with slashes preserved", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "workspaces/w1", displayName: "Team" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const workspace = await client.getWorkspace("workspaces/w1", { view: "COLUMN_ID_VIEW" });
    expect(workspace.displayName).toBe("Team");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1alpha1/workspaces/w1");
    expect(url.searchParams.get("view")).toBe("COLUMN_ID_VIEW");
  });

  test("deleteRow issues a DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch });
    const empty = await client.deleteRow("tables/t1/rows/r1");
    expect(empty).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/tables/t1/rows/r1");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updateRow sends a PATCH body with update mask and view", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tables/t1/rows/r1", values: { a: 1 } }));
    const client = new OrchidClient({ fetch });
    const row = await client.updateRow(
      "tables/t1/rows/r1",
      { values: { a: 1 } },
      { updateMask: "values", view: "VIEW_UNSPECIFIED" }
    );
    expect(row.values).toEqual({ a: 1 });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ values: { a: 1 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("values");
    expect(url.searchParams.get("view")).toBe("VIEW_UNSPECIFIED");
  });

  test("listRows passes filter, orderBy, size and token", async () => {
    const { fetch, calls } = mockFetch(() => json({ rows: [], nextPageToken: "" }));
    const client = new OrchidClient({ fetch });
    await client.listRows("tables/t1", {
      filter: 'name = "tables/t1/rows/r1"',
      orderBy: "updateTime desc",
      pageSize: 50,
      pageToken: "p2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/tables/t1/rows");
    expect(url.searchParams.get("filter")).toBe('name = "tables/t1/rows/r1"');
    expect(url.searchParams.get("orderBy")).toBe("updateTime desc");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("p2");
  });

  test("createRow posts JSON and returns the created row", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tables/t1/rows/r9", values: { title: "Hi" } }));
    const client = new OrchidClient({ fetch });
    const row = await client.createRow("tables/t1", { values: { title: "Hi" } }, { view: "COLUMN_ID_VIEW" });
    expect(row.name).toBe("tables/t1/rows/r9");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/tables/t1/rows");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ values: { title: "Hi" } });
  });

  test("batchCreate, batchUpdate and batchDelete hit their custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":batchCreate")) {
        return json({ rows: [{ name: "tables/t1/rows/a" }] });
      }
      if (url.pathname.endsWith(":batchUpdate")) {
        return json({ rows: [{ name: "tables/t1/rows/b" }] });
      }
      return json({});
    });
    const client = new OrchidClient({ fetch });
    const created = await client.batchCreateRows("tables/t1", {
      requests: [{ parent: "tables/t1", row: { values: { a: 1 } } }],
    });
    expect(created.rows?.[0]?.name).toBe("tables/t1/rows/a");

    const updated = await client.batchUpdateRows("tables/t1", {
      requests: [{ row: { name: "tables/t1/rows/b", values: { b: 2 } }, updateMask: "values" }],
    });
    expect(updated.rows?.[0]?.name).toBe("tables/t1/rows/b");

    const deleted = await client.batchDeleteRows("tables/t1", { names: ["tables/t1/rows/a"] });
    expect(deleted).toEqual({});

    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/v1alpha1/tables/t1/rows:batchCreate",
      "/v1alpha1/tables/t1/rows:batchUpdate",
      "/v1alpha1/tables/t1/rows:batchDelete",
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ names: ["tables/t1/rows/a"] });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tables: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTables()).resolves.toEqual({ tables: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listWorkspaces().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400, message: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getWorkspace("workspaces/w1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTables()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTables({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl("/v1alpha1/tables")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listTables()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path traversal in resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.getWorkspace("workspaces/../../admin")).toThrow("Unsafe resource name segment");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tables_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ tables: [{ name: "tables/t1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tables_list");
    if (!tool) {
      throw new Error("tables_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ tables: [{ name: "tables/t1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("rows_create handler validates input and forwards the row body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "tables/t1/rows/r2", values: { title: "x" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rows_create", { parent: "tables/t1" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("rows_create", {
      parent: "tables/t1",
      row: { values: { title: "x" } },
      view: "COLUMN_ID_VIEW",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ values: { title: "x" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("view")).toBe("COLUMN_ID_VIEW");
  });

  test("rows_batchDelete handler sends the names array", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("rows_batchDelete", {
      parent: "tables/t1",
      names: ["tables/t1/rows/a", "tables/t1/rows/b"],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ names: ["tables/t1/rows/a", "tables/t1/rows/b"] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/tables/t1/rows:batchDelete");
  });

  test("rows_patch handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("rows_patch", { name: "tables/t1/rows/r1", row: { values: {} } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools exposes all ten", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
