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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1/carriers");
    expect(keys).toContain("POST /v1/labels");
    expect(keys).toContain("PUT /v1/shipments/{shipment_id}");
    expect(keys).toContain("PATCH /v1/insurance/shipsurance/add_funds");
    expect(keys).toContain("DELETE /v1/tags/{tag_name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCarriers hits the carriers endpoint with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ carriers: [{ carrier_id: "se-1" }] }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listCarriers();
    expect(result).toEqual({ carriers: [{ carrier_id: "se-1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.shipengine.com/v1/carriers");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createLabel sends a JSON body and method POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ label_id: "se-123" }));
    const client = createClient({ fetch });
    const payload = { shipment: { shipment_id: "se-9" } };
    const result = await client.createLabel(payload);
    expect(result).toEqual({ label_id: "se-123" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.shipengine.com/v1/labels");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("path parameters are encoded and query parameters serialized", async () => {
    const { fetch, calls } = mockFetch(() => json({ labels: [] }));
    const client = new OrchidClient({ fetch });
    await client.getLabelById("se-1/2", { label_download_type: "url" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/labels/se-1%2F2");
    expect(url.searchParams.get("label_download_type")).toBe("url");
  });

  test("missing path parameter is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.resolvePath("/v1/labels/{label_id}", {})).toThrow("Missing path parameter: label_id");
    await expect(client.request("GET", "/v1/tags/{tag_name}", {})).rejects.toThrow("Missing path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tags: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTags()).resolves.toEqual({ tags: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTags().catch((err: unknown) => err);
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
    await expect(client.listCarriers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTags()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTags({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/tags")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const entry of SDK_ENDPOINTS) {
      expect(keys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameterised tools require their path values", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "get_label_by_id");
    if (!tool) {
      throw new Error("get_label_by_id tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { label_id: "se-1" } }).success).toBe(true);
  });

  test("list_tags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ tags: [{ name: "Priority" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_tags");
    if (!tool) {
      throw new Error("list_tags tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"tags\":[{\"name\":\"Priority\"}]}");
  });

  test("get_label_by_id handler forwards path params to the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ label_id: "se-42" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_label_by_id", { path: { label_id: "se-42" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.shipengine.com/v1/labels/se-42");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_tags", { path: { nope: "x" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_tags", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
