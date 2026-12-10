import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const metadata = { version: "0.1.0", count: 1 };
const inputs = { jurisdiction: "CO" };

const sampleLaw = {
  id: 1234,
  state: "CO",
  title: "Alternative Fuel Vehicle Tax Credit",
  text: "<p>html</p>",
  plaintext: "markdown",
  type: "State Incentives",
  categories: [{ code: "ELEC", title: "All-Electric Vehicles", category_type: "tech" }],
  types: [{ id: 1, title: "State Incentives", code: "STATEINC" }],
  references: [{ description: "Bill", url: "https://example.test/bill" }],
  topics: [{ id: 3, title: "Infrastructure Requirements", sort_order: 1 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1.{output_format}",
      "GET /v1/category-list.{output_format}",
      "GET /v1/pocs.{output_format}",
      "GET /v1/{id}.{output_format}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLaws expands the output format path parameter and forwards filters", async () => {
    const payload = { metadata, inputs, result: [sampleLaw] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listLaws({
      jurisdiction: "CO",
      limit: 5,
      technology: "ELEC",
      incentiveType: "TAX",
      regulationType: "REQ",
      userType: "FLEET",
      poc: true,
      recent: false,
      expired: false,
      lawType: "STATEINC",
      keyword: "credit",
      local: true,
      apiKey: "KEY",
    });
    expect(result.result[0]?.id).toBe(1234);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/transportation-incentives-laws/v1.json");
    expect(url.searchParams.get("jurisdiction")).toBe("CO");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("technology")).toBe("ELEC");
    expect(url.searchParams.get("incentive_type")).toBe("TAX");
    expect(url.searchParams.get("regulation_type")).toBe("REQ");
    expect(url.searchParams.get("user_type")).toBe("FLEET");
    expect(url.searchParams.get("poc")).toBe("true");
    expect(url.searchParams.get("recent")).toBe("false");
    expect(url.searchParams.get("expired")).toBe("false");
    expect(url.searchParams.get("law_type")).toBe("STATEINC");
    expect(url.searchParams.get("keyword")).toBe("credit");
    expect(url.searchParams.get("local")).toBe("true");
    expect(url.searchParams.get("api_key")).toBe("KEY");
  });

  test("listLaws defaults to the json output format and omits empty parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadata, inputs: {}, result: [] }));
    const client = createClient({ fetch });
    await client.listLaws({ keyword: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/v1.json")).toBe(true);
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("listCategories supports the xml format and category type", async () => {
    const payload = {
      metadata,
      inputs: { type: "tech" },
      result: [{ code: "ELEC", title: "Electric", category_type: "tech", sort_order: "1" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listCategories({ outputFormat: "xml", type: "tech" });
    expect(result.result).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/category-list.xml");
    expect(url.searchParams.get("type")).toBe("tech");
  });

  test("listPocs requires a jurisdiction and encodes it in the query string", async () => {
    const payload = {
      metadata,
      inputs: { jurisdiction: "CO" },
      result: [{ name: "Jane Doe", state: "CO", email: "jane@example.test" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listPocs({ jurisdiction: "CO" });
    expect(result.result[0]?.name).toBe("Jane Doe");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/v1/pocs.json")).toBe(true);
    expect(url.searchParams.get("jurisdiction")).toBe("CO");
  });

  test("getLaw interpolates the id path parameter and forwards poc/expired", async () => {
    const payload = { metadata, inputs: { id: 1234 }, result: sampleLaw };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getLaw({ id: 1234, poc: true, expired: true });
    expect(result.result.title).toBe("Alternative Fuel Vehicle Tax Credit");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/v1/1234.json")).toBe(true);
    expect(url.searchParams.get("poc")).toBe("true");
    expect(url.searchParams.get("expired")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down" }, 429, { "Retry-After": "0" })
        : json({ metadata, inputs, result: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLaws()).resolves.toEqual({ metadata, inputs, result: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPocs({ jurisdiction: "CO" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLaw({ id: 1 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLaws({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ metadata, inputs, result: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listLaws()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({ metadata, inputs, result: sampleLaw }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getLaw({ id: undefined as unknown as number })
    ).rejects.toThrow("Missing path parameter: id");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1.{output_format}",
      "GET /v1/category-list.{output_format}",
      "GET /v1/pocs.{output_format}",
      "GET /v1/{id}.{output_format}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_laws handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ metadata, inputs, result: [sampleLaw] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_laws");
    if (!tool) {
      throw new Error("list_laws tool missing");
    }
    const result = await tool.handler({ jurisdiction: "CO", limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Alternative Fuel Vehicle Tax Credit");
  });

  test("get_law handler validates input and forwards the id", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadata, inputs: { id: 7 }, result: sampleLaw }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_law", { id: "seven" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_law", { id: 7, poc: true });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/v1/7.json")).toBe(true);
    expect(url.searchParams.get("poc")).toBe("true");
  });

  test("list_pocs handler requires jurisdiction and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const missing = await server.callTool("list_pocs", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("list_pocs", { jurisdiction: "CO" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("list_categories handler rejects unknown category families", async () => {
    const { fetch } = mockFetch(() => json({ metadata, inputs: {}, result: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_categories", { type: "unknown" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_categories", { type: "incentive" });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toBe("apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi");
  });
});
