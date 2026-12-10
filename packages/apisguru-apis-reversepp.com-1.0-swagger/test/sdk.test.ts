import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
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
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /applicant_multi",
      "POST /applicant_single",
      "POST /free",
      "POST /partial_address_multi",
      "POST /partial_address_single",
      "POST /postcode_multi",
      "POST /postcode_single",
      "POST /proposal",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("postcodeMulti posts a JSON body to /postcode_multi", async () => {
    const { fetch, calls } = mockFetch(() => json([{ reference: "24/00123/FUL" }]));
    const client = new OrchidClient({ fetch });
    const result = await client.postcodeMulti({ postcode: "SW1A 1AA" });
    expect(result).toEqual([{ reference: "24/00123/FUL" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dev.reversepp.com/postcode_multi");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ postcode: "SW1A 1AA" });
  });

  test("every SDK method hits its own path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const criteria = { query: "Station Road" };
    await client.applicantMulti(criteria);
    await client.applicantSingle(criteria);
    await client.freeSearch(criteria);
    await client.partialAddressMulti(criteria);
    await client.partialAddressSingle(criteria);
    await client.postcodeMulti(criteria);
    await client.postcodeSingle(criteria);
    await client.proposal(criteria);
    const urls = calls.map((entry) => new URL(entry.url));
    expect(urls.map((url) => url.origin)).toEqual(new Array(8).fill("https://example.test"));
    expect(urls.map((url) => url.pathname)).toEqual([
      "/api/applicant_multi",
      "/api/applicant_single",
      "/api/free",
      "/api/partial_address_multi",
      "/api/partial_address_single",
      "/api/postcode_multi",
      "/api/postcode_single",
      "/api/proposal",
    ]);
    expect(calls.every((entry) => entry.method === "POST")).toBe(true);
  });

  test("extra headers are merged into every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Api-Key": "abc123" } });
    await client.freeSearch({ query: "Swimming Pool" });
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("abc123");
  });

  test("header values with CRLF are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.proposal({ proposal: "x" })).rejects.toThrow("Invalid CRLF");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ hits: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.postcodeSingle({ postcode: "SW1A 1AA" })).resolves.toEqual({ hits: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.proposal({ proposal: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "rate limited" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicantSingle({ applicant: "John Smith" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.partialAddressMulti({ address: "Station Road" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.postcodeMulti({ postcode: "SW1A 1AA" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/free")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("postcode_single handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ reference: "24/00123/FUL" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "postcode_single");
    if (!tool) {
      throw new Error("postcode_single tool missing");
    }
    const result = await tool.handler({ postcode: "SW1A 1AA" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"reference":"24/00123/FUL"}]');
    expect(calls[0]?.url).toBe("https://dev.reversepp.com/postcode_single");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("applicant_multi", { applicant: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("applicant_multi", { applicant: "John Smith", limit: 10 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
