import { afterAll, describe, expect, test } from "bun:test";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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

const EXPECTED_ENDPOINTS = 120;

describe("SDK endpoint manifest", () => {
  test("exposes every operation of the Superset OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS);
    expect(keys).toContain("GET /chart/");
    expect(keys).toContain("POST /security/login");
    expect(keys).toContain("GET /database/{pk}/select_star/{table_name}/{schema_name}/");
  });
});

describe("OrchidClient", () => {
  test("listCharts forwards Rison query parameters and decodes the envelope", async () => {
    const payload = { count: 1, ids: ["7"], result: [{ id: 7, slice_name: "Sales" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const response = await client.listCharts({ query: { q: "(page:0,page_size:1)" } });
    expect(response).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/chart/");
    expect(url.searchParams.get("q")).toBe("(page:0,page_size:1)");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createChart sends a JSON body with the JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 12, result: { id: 12 } }, 201));
    const client = createClient({ fetch });
    const created = await client.createChart({ slice_name: "Revenue", datasource_id: 3 });
    expect(created.id).toBe(12);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      slice_name: "Revenue",
      datasource_id: 3,
    });
  });

  test("path parameters are substituted in order", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1", result: { id: 9 } }));
    const client = new OrchidClient({ fetch });
    await client.getAnnotation(4, 9, { query: { q: "(keys:!(none))" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/annotation_layer/4/annotation/9");
    expect(url.searchParams.get("q")).toBe("(keys:!(none))");
  });

  test("missing path parameters are rejected before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("getChart")).rejects.toThrow('Missing path parameter "pk"');
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ count: 0, result: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDashboards()).resolves.toEqual({ count: 0, result: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMenu().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad query" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listQueries()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON in a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMenu()).rejects.toThrow("Malformed JSON response");
  });

  test("binary endpoints decode the response as a Blob", async () => {
    const zip = new Uint8Array([80, 75, 3, 4]);
    const { fetch } = mockFetch(
      () => new Response(zip, { status: 200, headers: { "Content-Type": "application/zip" } })
    );
    const client = new OrchidClient({ fetch });
    const blob = await client.exportCharts({ query: { q: "[1,2]" } });
    expect(blob instanceof Blob).toBe(true);
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(zip);
  });

  test("multipart imports forward the FormData body untouched", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "OK" }));
    const client = new OrchidClient({ fetch });
    const form = new FormData();
    form.append("overwrite", "true");
    form.append("formData", new Blob(["zip-bytes"]), "charts.zip");
    await client.importCharts(form);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("text endpoints return the raw response body", async () => {
    const { fetch } = mockFetch(() => new Response("dashboard: yaml", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.exportDashboards({ query: { q: "[3]" } })).resolves.toBe("dashboard: yaml");
  });

  test("rejects unsupported base URL protocols", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/chart/")).toThrow("Unsupported protocol");
  });

  test("protocol-relative paths cannot escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "http://example.test/api/v1" });
    const url = client.buildUrl("//evil.test/chart/");
    expect(url.origin).toBe("http://example.test");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getMenu()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("propagates caller abort signals", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMenu({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("OrchidClient over a real HTTP server", () => {
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith("/chart/") && request.method === "GET") {
        return Response.json({ count: 1, result: [{ id: 1, slice_name: "Live" }] });
      }
      if (url.pathname.endsWith("/security/login")) {
        const payload = await request.json();
        const user = typeof payload === "object" && payload !== null ? payload : {};
        const name = String((user as { username?: string }).username);
        return Response.json({ access_token: `token-for-${name}` });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });

  afterAll(() => {
    server.stop(true);
  });

  test("performs real GET and POST round trips", async () => {
    const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${server.port}/api/v1` });
    const charts = await client.listCharts();
    expect(charts.result?.[0]).toEqual({ id: 1, slice_name: "Live" });
    const login = await client.login({ username: "admin", password: "secret", provider: "db" });
    expect(login.access_token).toBe("token-for-admin");
  });

  test("maps HTTP failures onto ApiError with the response body", async () => {
    const client = new OrchidClient({
      baseUrl: `http://127.0.0.1:${server.port}/api/v1`,
      maxRetries: 0,
    });
    const error = await client.getChart(404).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(EXPECTED_ENDPOINTS);
    const endpointKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(endpointKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("list_charts handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, result: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_charts");
    if (!tool) {
      throw new Error("list_charts tool missing");
    }
    const result = await tool.handler({ query: { page: 0, page_size: 10 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"count":0,"result":[]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("page_size")).toBe("10");
  });

  test("create_chart handler forwards the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 5, result: { id: 5 } }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_chart", { body: { slice_name: "Funnel" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ slice_name: "Funnel" });
  });

  test("get_database_select_star_for_schema binds all path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "SELECT * FROM t" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_database_select_star_for_schema", {
      pk: 2,
      table_name: "orders",
      schema_name: "main",
    });
    expect(result.content[0]?.text).toBe('{"result":"SELECT * FROM t"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/v1/database/2/select_star/orders/main/"
    );
  });

  test("invalid input is rejected without hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_chart", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_menu", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS);
  });
});
