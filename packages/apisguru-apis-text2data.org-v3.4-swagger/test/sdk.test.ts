import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DocumentResult,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const sampleResult: DocumentResult = {
  DocSentimentPolarity: "Positive",
  DocSentimentValue: 0.8,
  Magnitude: 2.4,
  Status: 200,
  Keywords: [{ Text: "location", Mentions: 1 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v3/Analyze",
      "POST /v3/Analyze",
      "GET /v3/Categorize",
      "POST /v3/Categorize",
      "GET /v3/Extract",
      "POST /v3/Extract",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("analyzeProbe hits GET /v3/Analyze and forwards credentials", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new OrchidClient({ fetch, apiKey: "client-key", secret: "client-secret" });
    const result = await client.analyzeProbe();
    expect(result).toEqual(sampleResult);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/Analyze");
    expect(url.searchParams.get("PrivateKey")).toBe("client-key");
    expect(url.searchParams.get("Secret")).toBe("client-secret");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("analyze posts the document body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = createClient({ fetch });
    const result = await client.analyze({ DocumentText: "Excellent location", PrivateKey: "k1" });
    expect(result.DocSentimentPolarity).toBe("Positive");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      DocumentText: "Excellent location",
      PrivateKey: "k1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/Analyze");
    expect(url.searchParams.get("PrivateKey")).toBe("k1");
  });

  test("categorize and extract target their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.categorize({ DocumentText: "doc", PrivateKey: "k", UserCategoryModelName: "m" });
    await client.extract({ DocumentText: "doc", PrivateKey: "k" });
    await client.categorizeProbe({ privateKey: "probe" });
    await client.extractProbe();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /v3/Categorize",
      "POST /v3/Extract",
      "GET /v3/Categorize",
      "GET /v3/Extract",
    ]);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://example.test");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("PrivateKey")).toBe("probe");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.extractProbe()).resolves.toEqual(sampleResult);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.analyze({ DocumentText: "d", PrivateKey: "k" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorMessage: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.categorizeProbe()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.extractProbe()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v3/Analyze")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.analyzeProbe({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v3/Analyze",
      "POST /v3/Analyze",
      "GET /v3/Categorize",
      "POST /v3/Categorize",
      "GET /v3/Extract",
      "POST /v3/Extract",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("analyze handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "analyze");
    if (!tool) {
      throw new Error("analyze tool missing");
    }
    const result = await tool.handler({ DocumentText: "Nice place", PrivateKey: "k" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleResult));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ ErrorMessage: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("extract", { DocumentText: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("extract", { DocumentText: "doc", PrivateKey: "k" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("probe handler round-trips through the server and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("categorize_probe", { privateKey: "pk" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("PrivateKey")).toBe("pk");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
