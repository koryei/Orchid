import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CheckoutUtilityClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { CreateOriginKeysInput, MCP_TOOLS, createOriginKeysTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const SAMPLE = {
  originKeys: {
    "https://www.your-domain1.com": "your-origin-key-1",
    "https://www.your-domain2.com": "your-origin-key-2",
  },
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /originKeys", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/originKeys");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/originKeys");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("create_origin_keys")?.path).toBe("/originKeys");
  });
});

describe("CheckoutUtilityClient", () => {
  test("posts origin domains as JSON to the versioned base path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOriginKeys({
      originDomains: ["https://www.your-domain1.com"],
    });

    expect(result.originKeys?.["https://www.your-domain1.com"]).toBe("your-origin-key-1");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://checkout-test.adyen.com");
    expect(url.pathname).toBe("/v1/originKeys");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ originDomains: ["https://www.your-domain1.com"] });
    expect(call?.headers.get("Content-Type")).toBe("application/json");
  });

  test("sends the API key as the X-API-Key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new CheckoutUtilityClient({ fetch: mock.fetch, apiKey: "checkout-key" });
    await client.createOriginKeys({ originDomains: ["https://a.test", "https://b.test"] });

    expect(mock.calls[0]?.headers.get("X-API-Key")).toBe("checkout-key");
  });

  test("honours a custom base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.createOriginKeys({ originDomains: ["https://a.test"] });

    expect(mock.calls[0]?.url).toBe("https://example.test/v1/originKeys");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.createOriginKeys({ originDomains: ["https://a.test"] });

    expect(result.originKeys).toBeDefined();
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createOriginKeys({ originDomains: ["https://a.test"] });

    expect(result.originKeys?.["https://www.your-domain2.com"]).toBe("your-origin-key-2");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.createOriginKeys({ originDomains: ["https://a.test"] })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.createOriginKeys({ originDomains: ["https://a.test"] })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty origin domain list before issuing a request", () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.createOriginKeys({ originDomains: [] })).toThrow(
      "originDomains must contain at least one domain"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in a domain before issuing a request", () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.createOriginKeys({ originDomains: ["https://a.test\r\nX-Injected: 1"] })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.createOriginKeys({ originDomains: ["https://a.test"] })).rejects.toThrow(
      "Unsupported protocol: file:"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("create_origin_keys handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createOriginKeysTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ originDomains: ["https://a.test"], apiKey: "k" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.originKeys?.["https://www.your-domain1.com"]).toBe("your-origin-key-1");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get("X-API-Key")).toBe("k");
  });

  test("create_origin_keys schema rejects an empty domain list", () => {
    const parsed = CreateOriginKeysInput.safeParse({ originDomains: [] });
    expect(parsed.success).toBe(false);
  });

  test("create_origin_keys schema rejects unknown properties", () => {
    const parsed = CreateOriginKeysInput.safeParse({ originDomains: ["https://a.test"], unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
