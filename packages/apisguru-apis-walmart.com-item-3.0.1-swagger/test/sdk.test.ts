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
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

const credentials = {
  consumerId: "consumer-1",
  authSignature: "signature-1",
  timestamp: "1700000000",
  correlationId: "corr-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v2/feeds",
      "POST /v2/feeds",
      "GET /v2/feeds/{feedId}",
      "GET /v3/feeds",
      "POST /v3/feeds",
      "GET /v3/feeds/{feedId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getV3FeedItemStatus sends marketplace headers and query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ feedId: "F1", status: "PROCESSED" }));
    const client = new OrchidClient({ fetch, credentials });
    const result = await client.getV3FeedItemStatus({ feedId: "F1", includeDetails: "true", limit: "10" });
    expect(result).toEqual({ feedId: "F1", status: "PROCESSED" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/proxy/item-api-doc-app/rest/v3/feeds");
    expect(url.searchParams.get("feedId")).toBe("F1");
    expect(url.searchParams.get("includeDetails")).toBe("true");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(calls[0]?.headers.get("WM_CONSUMER.ID")).toBe("consumer-1");
    expect(calls[0]?.headers.get("WM_CONSUMER.CHANNEL.TYPE")).toBe("SWAGGER_CHANNEL_TYPE");
    expect(calls[0]?.headers.get("WM_SEC.AUTH_SIGNATURE")).toBe("signature-1");
    expect(calls[0]?.headers.get("WM_SEC.TIMESTAMP")).toBe("1700000000");
    expect(calls[0]?.headers.get("WM_SVC.NAME")).toBe("Walmart Marketplace");
    expect(calls[0]?.headers.get("WM_QOS.CORRELATION_ID")).toBe("corr-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getV2FeedItemsStatus interpolates and encodes the feedId path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/rest" });
    await client.getV2FeedItemsStatus({ feedId: "a/b c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/rest/v2/feeds/a%2Fb%20c");
    expect(calls[0]?.method).toBe("GET");
  });

  test("uploadV3ItemFeed posts multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ feedId: "NEW-FEED" }));
    const client = new OrchidClient({ fetch, credentials });
    const result = await client.uploadV3ItemFeed({ file: "<itemFeed/>", fileName: "items.xml", feedType: "item" });
    expect(result).toEqual({ feedId: "NEW-FEED" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("file")).toBeInstanceOf(Blob);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("feedType")).toBe("item");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getV2FeedItemStatus()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getV3FeedItemStatus().catch((err: unknown) => err);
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
    await expect(client.getV2FeedItemStatus()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getV3FeedItemStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getV2FeedItemStatus()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getV3FeedItemStatus({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v3/feeds")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test/rest" });
    expect(safe.buildUrl("/v3/feeds").toString()).toBe("https://example.test/rest/v3/feeds");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v2/feeds",
      "POST /v2/feeds",
      "GET /v2/feeds/{feedId}",
      "GET /v3/feeds",
      "POST /v3/feeds",
      "GET /v3/feeds/{feedId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("v3_get_feed_item_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ feedId: "F9", status: "PROCESSED" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "v3_get_feed_item_status");
    if (!tool) {
      throw new Error("v3_get_feed_item_status tool missing");
    }
    const result = await tool.handler({ feedId: "F9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"feedId\":\"F9\",\"status\":\"PROCESSED\"}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("v2_get_all_items_status", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("v2_get_all_items_status", { feedId: "F1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upload tool forwards the feed file through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ feedId: "UP-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("v2_upload_item_feed", { file: "<feed/>" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"feedId\":\"UP-1\"}");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
