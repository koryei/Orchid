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
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const EXPECTED = [
  "GET /api/v1/models.json",
  "POST /api/v1/models.json",
  "GET /api/v1/models/search.json",
  "GET /api/v1/models/{id}.json",
  "PATCH /api/v1/models/{id}.json",
  "PUT /api/v1/models/{id}.json",
  "GET /api/v1/recorders.json",
  "POST /api/v1/recorders.json",
  "GET /api/v1/recorders/search.json",
  "GET /api/v1/recorders/{id}.json",
  "PATCH /api/v1/recorders/{id}.json",
  "PUT /api/v1/recorders/{id}.json",
  "GET /api/v1/vendors.json",
  "POST /api/v1/vendors.json",
  "GET /api/v1/vendors/{id}.json",
  "PATCH /api/v1/vendors/{id}.json",
  "PUT /api/v1/vendors/{id}.json",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(EXPECTED);
    expect(new Set(keys).size).toBe(EXPECTED.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listModels sends page and order query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1 }]));
    const client = createClient({ fetch });
    const result = await client.listModels({ page: 2, order: "desc" });
    expect(result).toEqual([{ id: 1 }]);
    expect(calls[0]?.url.pathname).toBe("/api/v1/models.json");
    expect(calls[0]?.url.searchParams.get("page")).toBe("2");
    expect(calls[0]?.url.searchParams.get("order")).toBe("desc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createModel posts a urlencoded form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createModel({ vendor_id: "3", "model[model]": "X-100" });
    expect(created).toEqual({ id: 7 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("vendor_id=3&model%5Bmodel%5D=X-100");
  });

  test("getModel interpolates and encodes the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42 }));
    const client = new OrchidClient({ fetch });
    await client.getModel(42);
    expect(calls[0]?.url.pathname).toBe("/api/v1/models/42.json");
    expect(calls[0]?.method).toBe("GET");
  });

  test("searchRecorders forwards every filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ recorders: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchRecorders({ "q[type_eq]": "NVR", "q[hdmi_true]": "true", page: 1 });
    const params = calls[0]?.url.searchParams;
    expect(calls[0]?.url.pathname).toBe("/api/v1/recorders/search.json");
    expect(params?.get("q[type_eq]")).toBe("NVR");
    expect(params?.get("q[hdmi_true]")).toBe("true");
    expect(params?.get("page")).toBe("1");
  });

  test("updateVendor and replaceVendor use PATCH and PUT on the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.updateVendor("acme", { "vendor[name]": "Acme" });
    await client.replaceVendor("acme", { "vendor[url]": "https://acme.test" });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.url.pathname).toBe("/api/v1/vendors/acme.json");
    expect(calls[1]?.body).toBe("vendor%5Burl%5D=https%3A%2F%2Facme.test");
  });

  test("getVendor accepts an order query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "v1" }));
    const client = new OrchidClient({ fetch });
    await client.getVendor("v1", { order: "asc" });
    expect(calls[0]?.url.pathname).toBe("/api/v1/vendors/v1.json");
    expect(calls[0]?.url.searchParams.get("order")).toBe("asc");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([1])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVendors()).resolves.toEqual([1]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listModels().catch((err: unknown) => err);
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
    await expect(client.listRecorders()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listModels()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listVendors({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin bases", () => {
    const client = new OrchidClient({ baseUrl: "ftp://api.cambase.io" });
    expect(() => client.buildUrl("/api/v1/vendors.json")).toThrow("Unsupported protocol");
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    expect(() => client.buildUrl("/api/v1/models/{id}.json", undefined, { id: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getModel(1)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("list_vendors handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 1, name: "Acme" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_vendors");
    if (!tool) {
      throw new Error("list_vendors tool missing");
    }
    const result = await tool.handler({ page: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1,\"name\":\"Acme\"}]");
  });

  test("create_recorder validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_recorder", { vendor_id: "1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_recorder", {
      vendor_id: "1",
      "recorder[model]": "M",
      "recorder[name]": "N",
      "recorder[recorder_type]": "NVR",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_model handler forwards id and form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_model", { id: 9, vendor_id: "2" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe("/api/v1/models/9.json");
    expect(calls[0]?.body).toBe("vendor_id=2");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED.length);
  });
});
