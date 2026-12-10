import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WaybackClient,
  createClient,
  type AvailabilityResults,
} from "../src/client.js";
import {
  MCP_TOOLS,
  availableBodyInput,
  availableQueryInput,
  createMcpServer,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  body: string | null;
}

const RESULTS: AvailabilityResults = {
  results: [
    {
      url: "http://www.entish.org",
      timestamp: "2016-04-07T19:39:18Z",
      tag: "0",
      snapshot: {
        status: 200,
        timestamp: "2016-04-07T19:39:18Z",
        url: "http://web.archive.org/web/20160111075133/http://entish.org/",
      },
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /wayback/v1/available");
    expect(keys).toContain("POST /wayback/v1/available");
  });

  test("MCP_TOOLS covers the same operations with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("wayback_available_get")?.path).toBe("/wayback/v1/available");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("WaybackClient", () => {
  test("getAvailable sends every query parameter and repeats status_code", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getAvailable({
      url: "http://www.entish.org",
      timestamp: "2016-04-07",
      callback: "cb",
      timeout: 5,
      closest: "before",
      status_code: [200, 404],
      tag: "0",
    });

    expect(result.results[0]?.snapshot.status).toBe(200);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/wayback/v1/available");
    expect(url.searchParams.get("url")).toBe("http://www.entish.org");
    expect(url.searchParams.get("timestamp")).toBe("2016-04-07");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("timeout")).toBe("5");
    expect(url.searchParams.get("closest")).toBe("before");
    expect(url.searchParams.get("tag")).toBe("0");
    expect(url.searchParams.getAll("status_code")).toEqual(["200", "404"]);
  });

  test("getAvailable omits undefined query parameters", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = new WaybackClient({ fetch: mock.fetch });
    await client.getAvailable({ url: "http://www.cnn.com/" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.archive.org");
    expect([...url.searchParams.keys()]).toEqual(["url"]);
  });

  test("postAvailable posts the request list as a JSON body", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const requests = [
      { url: "http://www.entish.org", timestamp: "2016-04-07T19:39:18Z", tag: "0" },
      { url: "http://www.cnn.com/", tag: "1" },
    ];
    const result = await client.postAvailable({ requests, closest: "after", timeout: 10 });

    expect(result.results.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "[]")).toEqual(requests);
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/wayback/v1/available");
    expect(url.searchParams.get("closest")).toBe("after");
    expect(url.searchParams.get("timeout")).toBe("10");
    expect(url.searchParams.has("url")).toBe(false);
  });

  test("returns a JSON-P payload as raw text when the content type is javascript", async () => {
    const mock = makeFetch([
      new Response('cb({"results":[]})', {
        status: 200,
        headers: { "Content-Type": "application/javascript" },
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAvailable({ url: "http://www.cnn.com/", callback: "cb" });
    expect(result as unknown as string).toBe('cb({"results":[]})');
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(RESULTS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAvailable({ url: "http://www.cnn.com/" });

    expect(result.results.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 502),
      jsonResponse(RESULTS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.postAvailable({ requests: [{ url: "http://www.cnn.com/" }] });

    expect(result.results[0]?.tag).toBe("0");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: 400, message: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAvailable({ url: "http://www.cnn.com/" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAvailable({ url: "http://www.cnn.com/" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.getAvailable({ url: "http://www.cnn.com/" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getAvailable({ url: "http://www.cnn.com/" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK method", async () => {
    const mock = makeFetch([jsonResponse(RESULTS), jsonResponse(RESULTS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    const argsByTool: Record<string, unknown> = {
      wayback_available_get: { url: "http://www.entish.org", closest: "either" },
      wayback_available_post: { requests: [{ url: "http://www.cnn.com/" }] },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys.sort()).toEqual(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort());
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const tools = createTools(new WaybackClient({ fetch: mock.fetch }));
    const post = tools.find((tool) => tool.name === "wayback_available_post");
    expect(post).toBeDefined();

    await expect(post?.handler({ requests: [] })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("query schema requires url and rejects unknown properties", () => {
    expect(availableQueryInput.safeParse({}).success).toBe(false);
    expect(availableQueryInput.safeParse({ url: "http://x.test", extra: 1 }).success).toBe(false);
    expect(availableQueryInput.safeParse({ url: "http://x.test", closest: "sideways" }).success).toBe(false);
    expect(availableQueryInput.safeParse({ url: "http://x.test", closest: "after" }).success).toBe(true);
  });

  test("body schema requires at least one request and validates timestamps", () => {
    expect(availableBodyInput.safeParse({ requests: [] }).success).toBe(false);
    expect(availableBodyInput.safeParse({ requests: [{ url: "http://x.test", timestamp: "not-a-date" }] }).success).toBe(
      false
    );
    expect(availableBodyInput.safeParse({ requests: [{ url: "http://x.test", timestamp: "2016-04-07T19:39:18Z" }] }).success).toBe(
      true
    );
  });

  test("body schema rejects status codes outside the documented enum", () => {
    expect(availableBodyInput.safeParse({ requests: [{ url: "http://x.test" }], status_code: [200] }).success).toBe(true);
    expect(availableBodyInput.safeParse({ requests: [{ url: "http://x.test" }], status_code: [999] }).success).toBe(false);
  });
});
