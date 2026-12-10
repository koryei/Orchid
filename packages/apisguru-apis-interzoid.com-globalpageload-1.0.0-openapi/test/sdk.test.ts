import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GlobalPageLoadClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { GlobalPageLoadInput, MCP_TOOLS, createGlobalPageLoadTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Code: "Success",
  Credits: "24",
  Origin: "Paris",
  PageResponseStatus: "200",
  Seconds: "1.234",
  Contents: "OK",
};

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /globalpageload", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/globalpageload");
    expect(endpoint?.operationId).toBe("globalpageload");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/globalpageload");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("global_page_load")?.path).toBe("/globalpageload");
  });
});

describe("GlobalPageLoadClient", () => {
  test("sends query parameters for license, origin and url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.globalPageLoad({
      license: "secret-license",
      origin: "Paris",
      url: "https://www.interzoid.com",
    });

    expect(result.Seconds).toBe("1.234");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/globalpageload");
    expect(url.searchParams.get("license")).toBe("secret-license");
    expect(url.searchParams.get("origin")).toBe("Paris");
    expect(url.searchParams.get("url")).toBe("https://www.interzoid.com");
  });

  test("parses the full page load payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new GlobalPageLoadClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.globalPageLoad({
      license: "k",
      origin: "Tokyo",
      url: "https://example.com",
    });

    expect(result.Code).toBe("Success");
    expect(result.Origin).toBe("Paris");
    expect(result.PageResponseStatus).toBe("200");
    expect(result.Credits).toBe("24");
    expect(result.Contents).toBe("OK");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/globalpageload?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.globalPageLoad({ license: "k", origin: "Paris", url: "https://a.test" });

    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.globalPageLoad({ license: "k", origin: "Paris", url: "https://a.test" });

    expect(result.Seconds).toBe("1.234");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.globalPageLoad({ license: "k", origin: "Paris", url: "https://a.test" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.globalPageLoad({ license: "k", origin: "Paris", url: "https://a.test" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing license before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.globalPageLoad({ license: "", origin: "Paris", url: "https://a.test" })
    ).rejects.toThrow("license is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing url before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.globalPageLoad({ license: "k", origin: "Paris", url: "" })
    ).rejects.toThrow("url is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(
      client.globalPageLoad({ license: "k", origin: "Paris", url: "https://a.test" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("global_page_load handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGlobalPageLoadTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      license: "k",
      origin: "Seoul",
      url: "https://b.test",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Code).toBe("Success");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("origin")).toBe("Seoul");
  });

  test("global_page_load schema rejects an empty license", () => {
    const parsed = GlobalPageLoadInput.safeParse({ license: "", origin: "Paris", url: "https://a.test" });
    expect(parsed.success).toBe(false);
  });

  test("global_page_load schema rejects unknown properties", () => {
    const parsed = GlobalPageLoadInput.safeParse({
      license: "k",
      origin: "Paris",
      url: "https://a.test",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
