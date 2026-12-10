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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /listing_violation",
      "GET /listing_violation_summary",
      "POST /suppress_listing_violation",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getListingViolations sends the marketplace header and query params", async () => {
    const payload = {
      total: 1,
      limit: 10,
      offset: 0,
      listingViolations: [{ listingId: "1100000001", complianceType: "HTTPS" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.getListingViolations({
      marketplaceId: "EBAY_US",
      complianceType: "HTTPS",
      limit: "10",
      offset: "0",
      filter: "complianceState:{AT_RISK}",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/compliance/v1/listing_violation");
    expect(url.searchParams.get("compliance_type")).toBe("HTTPS");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("filter")).toBe("complianceState:{AT_RISK}");
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getListingViolationsSummary omits the marketplace header when not provided", async () => {
    const payload = {
      violationSummaries: [{ complianceType: "ASPECTS_ADOPTION", listingCount: 3, marketplaceId: "EBAY_GB" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getListingViolationsSummary();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(new URL(call?.url ?? "").pathname).toBe("/sell/compliance/v1/listing_violation_summary");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBeNull();
    expect(call?.headers.get("Authorization")).toBeNull();
  });

  test("getListingViolationsSummary forwards marketplace and compliance type", async () => {
    const { fetch, calls } = mockFetch(() => json({ violationSummaries: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/compliance/" });
    await client.getListingViolationsSummary({ marketplaceId: "EBAY_DE", complianceType: "HTTPS,PRODUCT_ADOPTION" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/compliance/listing_violation_summary");
    expect(url.searchParams.get("compliance_type")).toBe("HTTPS,PRODUCT_ADOPTION");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_DE");
  });

  test("suppressViolation posts a JSON body and tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.suppressViolation({ complianceType: "ASPECTS_ADOPTION", listingId: "1100000001" })
    ).resolves.toBeUndefined();
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      complianceType: "ASPECTS_ADOPTION",
      listingId: "1100000001",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ violationSummaries: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getListingViolationsSummary()).resolves.toEqual({ violationSummaries: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ errorId: 850001 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getListingViolations({ marketplaceId: "EBAY_US" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ errorId: 850001 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ errorId: 850101 }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getListingViolations({ marketplaceId: "INVALID" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getListingViolationsSummary()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getListingViolationsSummary({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/listing_violation")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "value\r\nX-Evil: 1" } });
    await expect(injected.getListingViolationsSummary()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /listing_violation",
      "GET /listing_violation_summary",
      "POST /suppress_listing_violation",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_listing_violations handler executes the SDK call", async () => {
    const payload = { total: 1, listingViolations: [{ listingId: "42" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_listing_violations");
    if (!tool) {
      throw new Error("get_listing_violations tool missing");
    }
    const result = await tool.handler({ marketplaceId: "EBAY_US", complianceType: "HTTPS" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls).toHaveLength(1);
  });

  test("get_listing_violations_summary validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errors: [] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_listing_violations_summary", { marketplaceId: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_listing_violations_summary", { marketplaceId: "EBAY_US" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("suppress_listing_violation handler posts the request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("suppress_listing_violation", {
      complianceType: "ASPECTS_ADOPTION",
      listingId: "1100000001",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ suppressed: true }));
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
