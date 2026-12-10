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

const ADDRESS = {
  city: "Brooklyn",
  country: "USA",
  email: "buyer@example.com",
  name: "Ada Lovelace",
  state: "NY",
  street1: "361 Stagg St",
  zip: "11206",
};

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /materials",
      "GET /model",
      "POST /model",
      "GET /model/quote",
      "GET /model/quote_attrs",
      "GET /model/{model_id}",
      "GET /order",
      "POST /order/confirm",
      "POST /order/create",
      "POST /order/shipping",
      "GET /order/{order_id}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient transport", () => {
  test("sends the api_key header and Accept header on GET /materials", async () => {
    const materials = [{ id: 1, type: "PLA", color: "True Red", color_sample: "#CF1B1D" }];
    const { fetch, calls } = mockFetch(() => json(materials));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getMaterials();
    expect(result).toEqual(materials);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.voodoomfg.com/api/2/materials");
    expect(calls[0]?.headers.get("api_key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("POST /model serialises the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, volume: 1 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/2/" });
    const created = await client.createModel({ file_url: "https://files.test/cube.stl" });
    expect(created.id).toBe(7);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://example.test/api/2/model");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ file_url: "https://files.test/cube.stl" });
  });

  test("GET /model/quote flattens query parameters including options[orientation]", async () => {
    const { fetch, calls } = mockFetch(() => json({ material_id: 3, quote: 12.5, unit_cost: 4.1 }));
    const client = new OrchidClient({ fetch });
    await client.getModelQuote({
      model_id: 1,
      material_id: 3,
      quantity: 3,
      units: "mm",
      orientation: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/2/model/quote");
    expect(url.searchParams.get("model_id")).toBe("1");
    expect(url.searchParams.get("material_id")).toBe("3");
    expect(url.searchParams.get("quantity")).toBe("3");
    expect(url.searchParams.get("units")).toBe("mm");
    expect(url.searchParams.get("options[orientation]")).toBe("true");
  });

  test("GET /model/quote_attrs omits undefined optional parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ quote: 1 }));
    const client = new OrchidClient({ fetch });
    await client.getModelQuoteAttrs({
      x: 1,
      y: 2,
      z: 3,
      volume: 6,
      surface_area: 22,
      material_id: 2,
      quantity: 1,
      units: "in",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("surface_area")).toBe("22");
    expect(url.searchParams.has("options[orientation]")).toBe(false);
  });

  test("path parameters are interpolated and URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, reference: "abc" }));
    const client = new OrchidClient({ fetch });
    await client.getModel(42);
    await client.getOrder("ref/with space");
    expect(calls[0]?.url).toBe("https://api.voodoomfg.com/api/2/model/42");
    expect(calls[1]?.url).toBe("https://api.voodoomfg.com/api/2/order/ref%2Fwith%20space");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOrders()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMaterials().catch((err: unknown) => err);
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
    await expect(client.getModel(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOrders()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMaterials({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(client.getMaterials()).rejects.toThrow("CRLF");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/materials")).toThrow("Unsupported protocol");
  });

  test("rejects absolute and protocol-relative paths to block SSRF", () => {
    const client = new OrchidClient({ baseUrl: "https://api.voodoomfg.com/api/2" });
    expect(() => client.buildUrl("https://evil.test/materials")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.test/materials")).toThrow("SSRF blocked");
    expect(client.buildUrl("/materials").origin).toBe("https://api.voodoomfg.com");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_materials handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 1, type: "PLA" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_materials");
    if (!tool) {
      throw new Error("list_materials tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1,\"type\":\"PLA\"}]");
  });

  test("create_model forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 9 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_model", { file_url: "https://files.test/a.obj" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ file_url: "https://files.test/a.obj" });
  });

  test("create_model rejects a non-URL file_url", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 9 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_model", { file_url: "not-a-url" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("create_order validates required fields and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_order", { models: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_order", {
      models: [{ material_id: 3, model_id: 1, quantity: 3, units: "mm" }],
      shipping_address: ADDRESS,
      shipping_service: "PRIORITY_OVERNIGHT",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_order validates the path parameter schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, reference: "abc" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_order", { order_id: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_order", { order_id: "abc" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.voodoomfg.com/api/2/order/abc");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
