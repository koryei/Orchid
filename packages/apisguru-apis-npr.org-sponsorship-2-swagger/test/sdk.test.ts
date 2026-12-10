import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
}

const VAST = "<VAST version=\"1.0\"><Ad id=\"AdswizzAd12345\"/></VAST>";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v2/ads",
      "POST /v2/ads",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAds returns the VAST XML document", async () => {
    const { fetch, calls } = mockFetch(() => xml(VAST));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer token" } });
    const result = await client.getAds({ forceResult: true, adCount: 3 });
    expect(result.status).toBe(200);
    expect(result.contentType).toBe("application/xml");
    expect(result.xml).toBe(VAST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sponsorship.api.npr.org");
    expect(url.pathname).toBe("/v2/ads");
    expect(url.searchParams.get("forceResult")).toBe("true");
    expect(url.searchParams.get("adCount")).toBe("3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("getAds reports a 202 accepted response with an empty document", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    const result = await client.getAds();
    expect(result.status).toBe(202);
    expect(result.xml).toBe("");
  });

  test("getAds omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml(VAST));
    const client = new OrchidClient({ fetch });
    await client.getAds({ adCount: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("receiveAdTracking posts a JSON Collection.Doc+JSON body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.receiveAdTracking({
      version: "1.0",
      attributes: { userAgent: "orchid-test" },
      items: [{ attributes: { adId: "AdswizzAd12345", event: "start" } }],
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/ads");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const parsed: unknown = JSON.parse(calls[0]?.body ?? "{}");
    expect(parsed).toEqual({
      version: "1.0",
      attributes: { userAgent: "orchid-test" },
      items: [{ attributes: { adId: "AdswizzAd12345", event: "start" } }],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response("", { status: 429, headers: { "Retry-After": "0" } })
        : xml(VAST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAds();
    expect(result.xml).toBe(VAST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => xml("<VAST version=\"1.0\"><error>down</error></VAST>", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAds().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(String(error.body)).toContain("<error>down</error>");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => xml("<VAST version=\"1.0\"><error>bad</error></VAST>", 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAds({ adCount: 9 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAds({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const protocolClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => protocolClient.buildUrl("/v2/ads")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => xml(VAST));
    const headerClient = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(headerClient.getAds()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v2/ads", "POST /v2/ads"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_ads handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => xml(VAST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_ads");
    if (!tool) {
      throw new Error("get_ads tool missing");
    }
    const result = await tool.handler({ adCount: 2, forceResult: true });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      contentType: "application/xml",
      xml: VAST,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("adCount")).toBe("2");
    expect(url.searchParams.get("forceResult")).toBe("true");
  });

  test("get_ads rejects out-of-range adCount through the Zod schema", async () => {
    const { fetch, calls } = mockFetch(() => xml(VAST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_ads", { adCount: 9 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("receive_ad_tracking forwards tracking documents", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("receive_ad_tracking", {
      attributes: { ipAddress: "10.0.0.1" },
      items: [{ attributes: { adId: "AdswizzAd12345", event: "midpoint" } }],
    });
    expect(ok.isError).toBeUndefined();
    const body: unknown = JSON.parse(calls[0]?.body ?? "{}");
    expect(body).toEqual({
      attributes: { ipAddress: "10.0.0.1" },
      items: [{ attributes: { adId: "AdswizzAd12345", event: "midpoint" } }],
    });
  });

  test("reports HTTP failures and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => xml("<VAST version=\"1.0\"><error>boom</error></VAST>", 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_ads", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
