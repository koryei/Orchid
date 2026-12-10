import { describe, expect, test } from "bun:test";
import { ApiError, InterzoidClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { GetCurrencyRateInput, MCP_TOOLS, createGetCurrencyRateTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
}

const SAMPLE = {
  Code: "EUR",
  Country: "European Union",
  Credits: "4821",
  Name: "Euro",
  Rate: "0.9215",
  Symbol: "EUR",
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
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", accept: headers.get("Accept") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getcurrencyrate", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getcurrencyrate");
    expect(endpoint?.operationId).toBe("getcurrencyrate");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getcurrencyrate");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_currency_rate")?.path).toBe("/getcurrencyrate");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("InterzoidClient", () => {
  test("sends license and symbol query parameters to the default host", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCurrencyRate({ license: "license-key", symbol: "EUR" });

    expect(result.Rate).toBe("0.9215");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getcurrencyrate");
    expect(url.searchParams.get("license")).toBe("license-key");
    expect(url.searchParams.get("symbol")).toBe("EUR");
  });

  test("parses the full currency rate payload and honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new InterzoidClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getCurrencyRate({ license: "k", symbol: "GBP" });

    expect(result.Code).toBe("EUR");
    expect(result.Country).toBe("European Union");
    expect(result.Name).toBe("Euro");
    expect(result.Symbol).toBe("EUR");
    expect(result.Credits).toBe("4821");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("symbol")).toBe("GBP");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCurrencyRate({ license: "k", symbol: "EUR" });

    expect(result.Rate).toBe("0.9215");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCurrencyRate({ license: "k", symbol: "JPY" });

    expect(result.Symbol).toBe("EUR");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "currency symbol not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCurrencyRate({ license: "k", symbol: "ZZZ" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 403 invalid license response", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getCurrencyRate({ license: "bad", symbol: "EUR" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(403);
    }
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCurrencyRate({ license: "k", symbol: "EUR" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCurrencyRate({ license: "", symbol: "EUR" })).rejects.toThrow("license is required");
    await expect(client.getCurrencyRate({ license: "k", symbol: "" })).rejects.toThrow("symbol is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection and non-HTTP base URLs", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(injected.getCurrencyRate({ license: "k", symbol: "EUR" })).rejects.toThrow("CRLF");

    const fileClient = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(fileClient.getCurrencyRate({ license: "k", symbol: "EUR" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        const timer = setTimeout(() => resolve(jsonResponse(SAMPLE)), 200);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    const client = createClient({ fetch: slowFetch as typeof globalThis.fetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getCurrencyRate({ license: "k", symbol: "EUR" })).rejects.toThrow("aborted");
  });

  test("returns an empty payload when the server responds with no body", async () => {
    const mock = makeFetch([new Response(null, { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCurrencyRate({ license: "k", symbol: "AUD" });

    expect(result).toBeUndefined();
  });
});

describe("MCP tool handlers", () => {
  test("get_currency_rate handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetCurrencyRateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", symbol: "CNY" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Name).toBe("Euro");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("symbol")).toBe("CNY");
    expect(url.searchParams.get("license")).toBe("k");
  });

  test("get_currency_rate schema rejects empty and unknown input", () => {
    expect(GetCurrencyRateInput.safeParse({ license: "", symbol: "EUR" }).success).toBe(false);
    expect(GetCurrencyRateInput.safeParse({ license: "k" }).success).toBe(false);
    expect(GetCurrencyRateInput.safeParse({ license: "k", symbol: "EUR", extra: true }).success).toBe(false);
  });

  test("every MCP tool exposes an executable handler for a manifest endpoint", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(keys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
    }
  });
});
