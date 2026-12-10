import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const BIN_ITEM = {
  data: { bin: "457173", brand: "VISA", country: "US" },
  message: "SUCCESS",
  result: 200,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /balance", "GET /{bin}"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("binLookup interpolates the BIN path segment and sends the API key", async () => {
    const { fetch, calls } = mockFetch(() => json([BIN_ITEM]));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const items = await client.binLookup({ bin: "457173" });
    expect(items).toEqual([BIN_ITEM]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.bintable.com");
    expect(url.pathname).toBe("/v1/457173");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("per-call API key overrides the client key and BIN is URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json([BIN_ITEM]));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.binLookup({ bin: "4571 73", apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/4571%2073");
    expect(url.searchParams.get("api_key")).toBe("call-key");
  });

  test("balanceLookup decodes the balance payload", async () => {
    const balance = { data: { balance: 100, expiry: "2030-01-01" }, message: "SUCCESS", result: 200 };
    const { fetch, calls } = mockFetch(() => json([balance]));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const items = await client.balanceLookup();
    expect(items).toEqual([balance]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/balance");
    expect(url.searchParams.get("api_key")).toBe("k");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([BIN_ITEM])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.binLookup({ bin: "457173" })).resolves.toEqual([BIN_ITEM]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.balanceLookup().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.binLookup({ bin: "457173" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.balanceLookup()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.balanceLookup({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/balance")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.binLookup({ bin: ".." })).toThrow("Path traversal blocked");
    expect(() => safe.binLookup({ bin: "" })).toThrow("must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /balance", "GET /{bin}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("bin_lookup handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([BIN_ITEM]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "bin_lookup");
    if (!tool) {
      throw new Error("bin_lookup tool missing");
    }
    const result = await tool.handler({ bin: "457173" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([BIN_ITEM]));
  });

  test("bin_lookup validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "invalid key" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("bin_lookup", { bin: "../etc/passwd" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("bin_lookup", { bin: "457173" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("balance_lookup handler returns balance data and unknown tools error", async () => {
    const balance = { data: { balance: 5 }, message: "SUCCESS", result: 200 };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([balance])).fetch }));
    const result = await server.callTool("balance_lookup", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([balance]));
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
