import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ClickMeterClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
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

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const SAMPLE_ACCOUNT = {
  email: "user@example.com",
  firstName: "Ada",
  lastName: "Lovelace",
  companyName: "Orchid",
  timezone: 1,
  timezonename: "Europe/Rome",
  redirectOnly: false,
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS lists every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(100);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const entry of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("me_getme")?.path).toBe("/me");
  });
});

describe("ClickMeterClient", () => {
  test("issues GET /me with the API key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key-123" });
    const result = await client.request<typeof SAMPLE_ACCOUNT>("GET", "/me");

    expect(result.email).toBe("user@example.com");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers["x-clickmeter-authkey"]).toBe("key-123");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apiv2.clickmeter.com");
    expect(url.pathname).toBe("/me");
  });

  test("substitutes path parameters and serialises query values", async () => {
    const mock = makeFetch([jsonResponse({ entities: [] })]);
    const client = new ClickMeterClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.request("GET", "/datapoints/{id}/aggregated", {
      params: { id: 42 },
      query: { timeFrame: "last7", hourly: true, offset: 0, toDay: undefined },
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/datapoints/42/aggregated");
    expect(url.searchParams.get("timeFrame")).toBe("last7");
    expect(url.searchParams.get("hourly")).toBe("true");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.has("toDay")).toBe(false);
  });

  test("encodes path parameters instead of injecting segments", async () => {
    const mock = makeFetch([jsonResponse({ entities: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.request("GET", "/domains/{id}", { params: { id: "../admin" } });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/domains/..%2Fadmin");
  });

  test("sends a JSON body for POST requests", async () => {
    const mock = makeFetch([jsonResponse({ id: 7, uri: "/conversions/7" })]);
    const client = createClient({ fetch: mock.fetch });
    const created = await client.request<{ id: number }>("POST", "/conversions", {
      body: { name: "signup", value: 12.5 },
    });

    expect(created.id).toBe(7);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "signup", value: 12.5 });
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_ACCOUNT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request<typeof SAMPLE_ACCOUNT>("GET", "/account");

    expect(result.firstName).toBe("Ada");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_ACCOUNT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request<typeof SAMPLE_ACCOUNT>("GET", "/account");

    expect(result.lastName).toBe("Lovelace");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.request("GET", "/conversions/1").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.request("GET", "/me")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an unresolved path template", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.request("GET", "/groups/{id}")).rejects.toThrow("Missing path parameter: id");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });

    await expect(client.request("GET", "/me")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("the datapoints list tool validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ entities: [] })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.path === "/datapoints" && entry.method === "GET");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ query: { limit: 5, type: "tp" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/datapoints");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("type")).toBe("tp");
  });

  test("the group delete tool substitutes the id path parameter", async () => {
    const mock = makeFetch([jsonResponse({ id: 9, uri: "/groups/9" })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find(
      (entry) => entry.name === "groups_delete"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ params: { id: "9" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(new URL(call?.url ?? "").pathname).toBe("/groups/9");
  });

  test("the tag name patch tool requires a body", () => {
    const tool = findTool("tags_patchtagname");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({ params: { tagId: "3" } }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ params: { tagId: "3" }, body: { Text: "renamed" } }).success
    ).toBe(true);
  });

  test("tool schemas reject unknown properties and missing path params", () => {
    const tool = findTool("conversions_delete");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({ params: { conversionId: "1" }, extra: true }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ params: {} }).success).toBe(false);
  });
});
