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

const SAMPLE_RESPONSE = {
  cacheDuration: "300s",
  fullHashes: [
    {
      fullHash: "aGVsbG8td29ybGQtaGFzaC1ieXRlcy0zMg==",
      fullHashDetails: [{ threatType: "MALWARE", attributes: ["CANARY"] }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /v5/hashes:search"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("safebrowsing.hashes.search");
  });
});

describe("OrchidClient", () => {
  test("searchHashes joins prefixes and hits the custom method path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RESPONSE));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.searchHashes({ hashPrefixes: ["AAAA", "BBBB"] });
    expect(result).toEqual(SAMPLE_RESPONSE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://safebrowsing.googleapis.com");
    expect(url.pathname).toBe("/v5/hashes:search");
    expect(url.searchParams.get("hashPrefixes")).toBe("AAAA,BBBB");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchHashes forwards Google standard query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.searchHashes({
      hashPrefixes: ["CCCC"],
      xgafv: "2",
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota-1",
      fields: "fullHashes",
      oauthToken: "oauth-token",
      accessToken: "access-token",
      callback: "cb",
      uploadProtocol: "raw",
      uploadType: "media",
      key: "call-key",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v5/hashes:search");
    const params = url.searchParams;
    expect(params.get("$.xgafv")).toBe("2");
    expect(params.get("alt")).toBe("json");
    expect(params.get("prettyPrint")).toBe("true");
    expect(params.get("quotaUser")).toBe("quota-1");
    expect(params.get("fields")).toBe("fullHashes");
    expect(params.get("oauth_token")).toBe("oauth-token");
    expect(params.get("access_token")).toBe("access-token");
    expect(params.get("callback")).toBe("cb");
    expect(params.get("upload_protocol")).toBe("raw");
    expect(params.get("uploadType")).toBe("media");
    expect(params.get("key")).toBe("call-key");
  });

  test("rejects empty and oversized prefix lists without calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.searchHashes({ hashPrefixes: [] })).rejects.toThrow("at least one");
    const tooMany = Array.from({ length: 1001 }, (_value, index) => `P${index}`);
    await expect(client.searchHashes({ hashPrefixes: tooMany })).rejects.toThrow("more than 1000");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json(SAMPLE_RESPONSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchHashes({ hashPrefixes: ["AAAA"] })).resolves.toEqual(SAMPLE_RESPONSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchHashes({ hashPrefixes: ["AAAA"] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchHashes({ hashPrefixes: ["AAAA"] })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchHashes({ hashPrefixes: ["AAAA"] })).rejects.toThrow(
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
    await expect(
      client.searchHashes({ hashPrefixes: ["AAAA"] }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header values", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v5/hashes:search")).toThrow("Unsupported protocol");
    const headerClient = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\ninjected" },
      maxRetries: 0,
    });
    await expect(headerClient.searchHashes({ hashPrefixes: ["AAAA"] })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v5/hashes:search"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ hashPrefixes: ["AAAA"], unexpected: true }).success).toBe(
        false
      );
      expect(tool.inputSchema.safeParse({ hashPrefixes: [] }).success).toBe(false);
    }
  });

  test("search_hashes handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RESPONSE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_hashes");
    if (!tool) {
      throw new Error("search_hashes tool missing");
    }
    const result = await tool.handler({ hashPrefixes: ["AAAA"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE_RESPONSE));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("hashPrefixes")).toBe("AAAA");
  });

  test("search_hashes reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "quota" }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0, baseDelayMs: 1 }));
    const failure = await server.callTool("search_hashes", { hashPrefixes: ["AAAA"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("invalid input and unknown tools return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("search_hashes", { hashPrefixes: "not-an-array" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-safebrowsing-v5-openapi");
  });
});
