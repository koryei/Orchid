import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExtractionClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json;charset=UTF-8", ...headers },
  });
}

const sampleResponse = {
  url: "https://example.com/product/1",
  runtimeConfigId: "rc_1",
  sequenceNumber: 3,
  timestamp: 1_700_000_000_000,
  pageData: { url: "https://example.com/product/1", statusCode: 200 },
  extractorData: { url: "https://example.com/product/1", data: [{ title: "Widget", price: "9.99" }] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /extractor/{extractorId}",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId).toBe("queryExtractor");
    }
  });
});

describe("ExtractionClient", () => {
  test("queryExtractor hits the extractor path with url and api key", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new ExtractionClient({ fetch, apiKey: "secret-key" });
    const result = await client.queryExtractor("my_extractor", "https://example.com/product/1");
    expect(result.sequenceNumber).toBe(3);
    expect(result.extractorData?.data?.[0]?.title).toBe("Widget");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://extraction.import.io");
    expect(url.pathname).toBe("/extractor/my_extractor");
    expect(url.searchParams.get("url")).toBe("https://example.com/product/1");
    expect(url.searchParams.get("_apikey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createClient omits the api key when it is not configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "nope", exceptionType: "ExtractorNotFound" }));
    const client = createClient({ fetch });
    const result = await client.queryExtractor("abc123", "http://example.org");
    expect(result.exceptionType).toBe("ExtractorNotFound");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("_apikey")).toBe(false);
    expect(url.searchParams.get("url")).toBe("http://example.org/");
  });

  test("rejects unsafe extractor ids and non http urls before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new ExtractionClient({ fetch });
    await expect(client.queryExtractor("../admin", "https://example.com")).rejects.toThrow(
      "Invalid extractorId"
    );
    await expect(client.queryExtractor("bad/id", "https://example.com")).rejects.toThrow(
      "Invalid extractorId"
    );
    await expect(client.queryExtractor("ok_id", "file:///etc/passwd")).rejects.toThrow(
      "Unsupported url protocol"
    );
    await expect(client.queryExtractor("ok_id", "not a url")).rejects.toThrow("Invalid url");
    expect(calls).toHaveLength(0);
  });

  test("buildUrl rejects unsupported protocols and missing path params", () => {
    expect(() => new ExtractionClient({ baseUrl: "ftp://example.test" }).buildUrl("/extractor/{extractorId}", { extractorId: "x" })).toThrow(
      "Unsupported protocol"
    );
    const client = new ExtractionClient({ baseUrl: "https://extraction.import.io/" });
    expect(client.buildUrl("/extractor/{extractorId}", { extractorId: "x" }).toString()).toBe(
      "https://extraction.import.io/extractor/x"
    );
    expect(() => client.buildUrl("/extractor/{extractorId}")).toThrow("Missing required path parameter");
    expect(client.buildUrl("/extractor/{extractorId}", { extractorId: "x" }, { q: "a b", skip: "" }).toString()).toBe(
      "https://extraction.import.io/extractor/x?q=a+b"
    );
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new ExtractionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.queryExtractor("my_extractor", "https://example.com");
    expect(result.runtimeConfigId).toBe("rc_1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ExtractionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.queryExtractor("my_extractor", "https://example.com").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 and exposes the API error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "Unauthorized" }, 401));
    const client = new ExtractionClient({ fetch, maxRetries: 3 });
    const error = await client.queryExtractor("my_extractor", "https://example.com").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ code: 401, message: "Unauthorized" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ExtractionClient({ fetch, maxRetries: 0 });
    await expect(client.queryExtractor("my_extractor", "https://example.com")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(sampleResponse));
    const client = new ExtractionClient({
      fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.queryExtractor("my_extractor", "https://example.com")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards caller aborts to the request signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ExtractionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.queryExtractor("my_extractor", "https://example.com", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out a hanging request via AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    };
    const client = new ExtractionClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.queryExtractor("my_extractor", "https://example.com")).rejects.toThrow(
      "timeout"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS[0]?.operationId).toBe("queryExtractor");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("query_extractor handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new ExtractionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_extractor");
    if (!tool) {
      throw new Error("query_extractor tool missing");
    }
    const result = await tool.handler({
      extractorId: "my_extractor",
      url: "https://example.com/product/1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").runtimeConfigId).toBe("rc_1");
    expect(calls).toHaveLength(1);
  });

  test("validates input before calling the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const server = createMcpServer(new ExtractionClient({ fetch }));
    const badUrl = await server.callTool("query_extractor", {
      extractorId: "my_extractor",
      url: "javascript:alert(1)",
    });
    expect(badUrl.isError).toBe(true);
    const missing = await server.callTool("query_extractor", { extractorId: "my_extractor" });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "Unauthorized" }, 401));
    const server = createMcpServer(new ExtractionClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("query_extractor", {
      extractorId: "my_extractor",
      url: "https://example.com",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ExtractionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-import.io-extraction-1.0-swagger");
    expect(server.version).toBe("1.0");
  });
});
