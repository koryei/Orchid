import { describe, expect, test } from "bun:test";
import { ApiError, EnvoiceClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover the same 61 operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(61);
    expect(MCP_TOOLS.length).toBe(61);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
  });

  test("every MCP tool exposes a Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("invoice-details")?.path).toBe("/api/invoice/details");
    expect(findTool("missing-tool")).toBeUndefined();
  });
});

describe("EnvoiceClient", () => {
  test("sends auth headers and path query parameters", async () => {
    const mock = makeFetch([jsonResponse({ Id: 7, Name: "Acme" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.clientDetails({ id: 7, key: "k-1", secret: "s-1" });

    expect(result).toEqual({ Id: 7, Name: "Acme" });
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://www.envoice.in");
    expect(url.pathname).toBe("/api/client/details");
    expect(url.searchParams.get("id")).toBe("7");
    expect(call?.headers["x-auth-key"]).toBe("k-1");
    expect(call?.headers["x-auth-secret"]).toBe("s-1");
  });

  test("uses constructor credentials and serializes JSON bodies", async () => {
    const mock = makeFetch([jsonResponse(42)]);
    const client = new EnvoiceClient({
      fetch: mock.fetch,
      baseUrl: "https://tenant.example.test",
      apiKey: "ctor-key",
      apiSecret: "ctor-secret",
    });
    const id = await client.invoiceNew({ body: { Number: "INV-1", Items: [] } });

    expect(id).toBe(42);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://tenant.example.test/api/invoice/new");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(call?.headers["x-auth-key"]).toBe("ctor-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ Number: "INV-1", Items: [] });
  });

  test("serializes pagination query options for list endpoints", async () => {
    const mock = makeFetch([jsonResponse({ Count: 1, Result: [] })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    await client.invoiceAll({ page: 2, pageSize: 25 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/invoice/all");
    expect(url.searchParams.get("queryOptions.page")).toBe("2");
    expect(url.searchParams.get("queryOptions.pageSize")).toBe("25");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([{ Id: 1 }]),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.taxAll();

    expect(result).toEqual([{ Id: 1 }]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(true),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.invoiceChangeStatus({ body: { Id: 1, Status: "Paid" } });

    expect(result).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.orderDetails({ id: 3 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.workTypeAll()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing auth key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.clientAll()).rejects.toThrow("x-auth-key is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.clientAll({ key: "bad\r\nInjected: 1" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("handles empty 204 responses as void", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    const result = await client.productUpdate({ body: { Id: 1 } });

    expect(result).toBeUndefined();
  });
});

describe("MCP tool handlers", () => {
  test("invoice-details handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ Id: 11, Number: "INV-11" })]);
    const tool = createTools({ fetch: mock.fetch, apiKey: "k" }).find(
      (entry) => entry.name === "invoice-details"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ id: 11 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual({ Id: 11, Number: "INV-11" });
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/invoice/details");
    expect(url.searchParams.get("id")).toBe("11");
  });

  test("work-type-search handler forwards all query options", async () => {
    const mock = makeFetch([jsonResponse([{ Id: 1, Title: "Design" }])]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.name === "work-type-search");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      key: "k",
      query: "design",
      orderBy: "Title",
      order: "Asc",
      page: 1,
      pageSize: 10,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/worktype/search");
    expect(url.searchParams.get("queryOptions.query")).toBe("design");
    expect(url.searchParams.get("queryOptions.orderBy")).toBe("Title");
    expect(url.searchParams.get("queryOptions.order")).toBe("Asc");
    expect(url.searchParams.get("queryOptions.page")).toBe("1");
    expect(url.searchParams.get("queryOptions.pageSize")).toBe("10");
  });

  test("schemas reject unknown properties and wrong types", () => {
    const details = findTool("invoice-details");
    expect(details?.inputSchema.safeParse({ id: 1, unexpected: true }).success).toBe(false);
    expect(details?.inputSchema.safeParse({ id: "not-a-number" }).success).toBe(false);
    expect(details?.inputSchema.safeParse({ id: 1 }).success).toBe(true);

    const search = findTool("work-type-search");
    expect(search?.inputSchema.safeParse({ order: "Sideways" }).success).toBe(false);
    expect(search?.inputSchema.safeParse({ order: "Desc" }).success).toBe(true);
  });

  test("post endpoints require a body and accept nested JSON", async () => {
    const mock = makeFetch([jsonResponse(5)]);
    const tool = createTools({ fetch: mock.fetch, apiKey: "k" }).find((entry) => entry.name === "client-new");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    const parsed = tool.inputSchema.safeParse({ body: { Name: "Acme", AdditionalEmails: [{ Email: "a@b.c" }] } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toBe(5);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      Name: "Acme",
      AdditionalEmails: [{ Email: "a@b.c" }],
    });
  });
});
