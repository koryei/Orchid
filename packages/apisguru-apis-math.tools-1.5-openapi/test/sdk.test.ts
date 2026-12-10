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
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const okEnvelope = {
  success: { total: 1 },
  copyright: { copyright: "2019-21 https://math.tools" },
  contents: { number: 32, base: { from: 10, to: 2 }, answer: "100000" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /numbers/base");
    expect(keys).toContain("GET /numbers/nod");
    expect(keys).toContain("GET /numbers/prime/is-prime");
    expect(keys).toContain("GET /numbers/random");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("toBinary sends number and from as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(okEnvelope));
    const client = new OrchidClient({ fetch });
    const result = await client.toBinary({ number: 32, from: 10 });
    expect(result.contents?.answer).toBe("100000");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://api.math.tools");
    expect(calls[0]?.url.pathname).toBe("/numbers/base/binary");
    expect(calls[0]?.url.searchParams.get("number")).toBe("32");
    expect(calls[0]?.url.searchParams.get("from")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("convertBase forwards number, from and to", async () => {
    const { fetch, calls } = mockFetch(() => json(okEnvelope));
    const client = createClient({ fetch });
    await client.convertBase({ number: 32, to: 2 });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/numbers/base");
    expect(url?.searchParams.get("number")).toBe("32");
    expect(url?.searchParams.get("to")).toBe("2");
    expect(url?.searchParams.has("from")).toBe(false);
  });

  test("sends the API secret header and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { answer: true } }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key", headers: { "X-Trace": "abc" } });
    await client.isPrime({ number: 227 });
    expect(calls[0]?.headers.get("X-Mathtools-Api-Secret")).toBe("secret-key");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.url.pathname).toBe("/numbers/prime/is-prime");
  });

  test("requests without parameters still hit the right path", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { nod: {} } }));
    const client = new OrchidClient({ fetch });
    await client.numberOfTheDay();
    expect(calls[0]?.url.toString()).toBe("https://api.math.tools/numbers/nod");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json(okEnvelope)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.toHex({ number: 78 });
    expect(result.contents?.answer).toBe("100000");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.toOctal({ number: 78 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.random()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.piDigits({ from: 0, to: 10 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.isSquare({ number: 16 }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/numbers/pi")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/numbers/pi").origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(okEnvelope));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.isCube({ number: 27 })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...toolKeys].sort()).toEqual([...sdkKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const factTool = MCP_TOOLS.find((tool) => tool.path === "/numbers/fact");
    expect(factTool?.inputSchema.safeParse({}).success).toBe(false);
    expect(factTool?.inputSchema.safeParse({ number: 11 }).success).toBe(true);
  });

  test("numbers_nod handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ contents: { nod: { numbers: { number: "56006" } } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "numbers_nod");
    if (!tool) {
      throw new Error("numbers_nod tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("56006");
    expect(calls[0]?.url.pathname).toBe("/numbers/nod");
  });

  test("numbers_base handler forwards parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(okEnvelope));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "numbers_base");
    if (!tool) {
      throw new Error("numbers_base tool missing");
    }
    const result = await tool.handler({ number: 32, from: 10, to: 2 });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("to")).toBe("2");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("numbers_fact", { number: "eleven" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("numbers_fact", { number: 11 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json(okEnvelope));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
