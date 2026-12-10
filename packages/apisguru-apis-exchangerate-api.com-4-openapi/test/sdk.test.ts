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

const usdPayload = {
  base: "USD",
  date: "2024-04-26",
  rates: { USD: 1, EUR: 0.9331, GBP: 0.8014 },
  time_last_updated: 1714132803,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /latest/{base_currency}"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLatestRates hits /latest/{base_currency} and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(usdPayload));
    const client = new OrchidClient({ fetch });
    const rates = await client.getLatestRates("USD");
    expect(rates).toEqual(usdPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.exchangerate-api.com/v4/latest/USD");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("supports a custom base URL via the factory", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...usdPayload, base: "EUR" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getLatestRates("EUR");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/latest/EUR");
  });

  test("rejects unsafe path parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(usdPayload));
    const client = new OrchidClient({ fetch });
    await expect(client.getLatestRates("../etc/passwd")).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
  });

  test("getLatestRatesSafe returns the 404 error payload instead of throwing", async () => {
    const { fetch } = mockFetch(() => json({ result: "error", error_type: "unsupported-code" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.getLatestRatesSafe("ZZZ");
    expect(result).toEqual({ result: "error", error_type: "unsupported-code" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(usdPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLatestRates("USD")).resolves.toEqual(usdPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLatestRates("USD").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "error" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLatestRates("ZZZ")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getLatestRates("USD")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLatestRates("USD", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/latest/USD")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /latest/{base_currency}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ base_currency: "USD", unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      expect(tool.inputSchema.safeParse({ base_currency: "USD" }).success).toBe(true);
    }
  });

  test("get_latest_rates handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(usdPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_latest_rates");
    if (!tool) {
      throw new Error("get_latest_rates tool missing");
    }
    const result = await tool.handler({ base_currency: "USD" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(usdPayload);
  });

  test("get_latest_rates reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ result: "error" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_latest_rates", { base_currency: "ZZZ" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("get_latest_rates can return the 404 payload on request", async () => {
    const { fetch } = mockFetch(() => json({ result: "error", error_type: "unsupported-code" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_latest_rates", {
      base_currency: "ZZZ",
      tolerateUnsupported: true,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual({
      result: "error",
      error_type: "unsupported-code",
    });
  });

  test("invalid input and unknown tools return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(usdPayload)).fetch }));
    const invalid = await server.callTool("get_latest_rates", { base_currency: "" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
