import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Export,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SCOPE = "subscriptions/00000000-0000-0000-0000-000000000000";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.CostManagement/operations",
      "GET /{scope}/providers/Microsoft.CostManagement/dimensions",
      "GET /{scope}/providers/Microsoft.CostManagement/exports",
      "DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      "GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      "PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      "POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
      "GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
      "POST /{scope}/providers/Microsoft.CostManagement/query",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.CostManagement/dimensions/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CostManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listDimensions forwards $filter, $expand, $top and $skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDimensions(SCOPE, {
      filter: "properties/category eq 'resourceId'",
      expand: "properties/data",
      top: 5,
      skiptoken: "AQAAAA==",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.CostManagement/dimensions`);
    expect(url.searchParams.get("$filter")).toBe("properties/category eq 'resourceId'");
    expect(url.searchParams.get("$expand")).toBe("properties/data");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skiptoken")).toBe("AQAAAA==");
  });

  test("export CRUD methods use the right verbs and paths", async () => {
    const exportBody: Export = { name: "TestExport", properties: { format: "Csv" } };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/runHistory") ? json({ value: [] }) : json(exportBody)
    );
    const client = new OrchidClient({ fetch });

    await client.listExports(SCOPE);
    await client.getExport(SCOPE, "TestExport");
    await client.createOrUpdateExport(SCOPE, "TestExport", exportBody);
    await client.runExport(SCOPE, "TestExport");
    await client.getExportExecutionHistory(SCOPE, "TestExport");
    await client.deleteExport(SCOPE, "TestExport");

    const summary = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(summary).toEqual([
      `GET /${SCOPE}/providers/Microsoft.CostManagement/exports`,
      `GET /${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport`,
      `PUT /${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport`,
      `POST /${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport/run`,
      `GET /${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport/runHistory`,
      `DELETE /${SCOPE}/providers/Microsoft.CostManagement/exports/TestExport`,
    ]);
    expect(calls[2]?.body).toBe(JSON.stringify(exportBody));
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("queryUsage posts the QueryDefinition as JSON", async () => {
    const result = {
      properties: { columns: [{ name: "PreTaxCost", type: "Number" }], rows: [[19.5]] },
    };
    const { fetch, calls } = mockFetch(() => json(result));
    const client = new OrchidClient({ fetch });
    const body = { type: "Usage", timeframe: "MonthToDate" } as const;
    const response = await client.queryUsage(SCOPE, body);
    expect(response).toEqual(result);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/${SCOPE}/providers/Microsoft.CostManagement/query`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("sends the bearer token produced by getAuthHeader", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, getAuthHeader: () => "Bearer abc.def" });
    await client.listExports(SCOPE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc.def");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe scopes and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/{scope}/providers/Microsoft.CostManagement/exports", { scope: "../../etc/passwd" })
    ).toThrow("Unsafe scope parameter");
    expect(() =>
      client.buildUrl("/{scope}/providers/Microsoft.CostManagement/exports", { scope: "subscriptions/1?x=1" })
    ).toThrow("Unsafe scope parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/{scope}/provider", {})).toThrow("Missing required path parameter: scope");
    expect(() => client.buildUrl("/{scope}/provider", { scope: "" })).toThrow("scope must not be empty");
  });

  test("sanitizes CRLF in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok" }, maxRetries: 0 });
    await client.listOperations();
    const injecting = new OrchidClient({
      fetch,
      headers: { Authorization: "Bearer a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injecting.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.find((tool) => tool.name === "query_usage")?.inputSchema.safeParse({ scope: SCOPE }).success).toBe(
      false
    );
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "op" }] }));
  });

  test("query_usage validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_usage", { scope: SCOPE, body: { type: "Usage" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_usage", { scope: SCOPE, body: { type: "Usage", timeframe: "MonthToDate" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("exports_delete and exports_execute return confirmation payloads", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("exports_delete", { scope: SCOPE, exportName: "TestExport" });
    expect(deleted.content[0]?.text).toBe(JSON.stringify({ deleted: true }));
    const executed = await server.callTool("exports_execute", { scope: SCOPE, exportName: "TestExport" });
    expect(executed.content[0]?.text).toBe(JSON.stringify({ executed: true }));
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
