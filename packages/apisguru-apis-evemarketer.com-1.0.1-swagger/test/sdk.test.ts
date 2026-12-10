import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: RequestInit["body"];
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
}

const SAMPLE_ENTRY = {
  buy: { avg: 1.5, max: 2, median: 1.4, min: 1, percentile: 1.1, stddev: 0.2, volume: 100 },
  sell: { avg: 1.9, max: 3, median: 1.8, min: 1.5, percentile: 1.6, stddev: 0.3, volume: 200 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /marketstat",
      "POST /marketstat",
      "GET /marketstat/json",
      "POST /marketstat/json",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMarketstat returns the XML body and sends comma-joined typeids", async () => {
    const { fetch, calls } = mockFetch(() => xml("<eveapi><result /></eveapi>"));
    const client = new OrchidClient({ fetch });
    const result = await client.getMarketstat({ typeid: [34, 35], regionlimit: 10000002 });
    expect(result).toBe("<eveapi><result /></eveapi>");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ec/marketstat");
    expect(url.searchParams.get("typeid")).toBe("34,35");
    expect(url.searchParams.get("regionlimit")).toBe("10000002");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("postMarketstat sends multipart form data with every typeid", async () => {
    const { fetch, calls } = mockFetch(() => xml("<eveapi />"));
    const client = new OrchidClient({ fetch });
    await client.postMarketstat({ typeid: [34, 35], usesystem: 30000142 });
    expect(calls[0]?.method).toBe("POST");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.getAll("typeid")).toEqual(["34", "35"]);
      expect(body.get("usesystem")).toBe("30000142");
    }
  });

  test("getMarketstatJson decodes the JSON array and omits absent filters", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE_ENTRY]));
    const client = createClient({ fetch });
    const result = await client.getMarketstatJson({ typeid: [44992] });
    expect(result).toEqual([SAMPLE_ENTRY]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ec/marketstat/json");
    expect(url.searchParams.get("typeid")).toBe("44992");
    expect(url.searchParams.has("regionlimit")).toBe(false);
    expect(url.searchParams.has("usesystem")).toBe(false);
  });

  test("postMarketstatJson posts typeids as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.postMarketstatJson({ typeid: [34], regionlimit: 10000002 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/marketstat/json");
    expect(url.searchParams.get("typeid")).toBe("34");
    expect(url.searchParams.get("regionlimit")).toBe("10000002");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([SAMPLE_ENTRY])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMarketstatJson()).resolves.toEqual([SAMPLE_ENTRY]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMarketstat({ typeid: [34] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad params" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMarketstatJson({ typeid: [1] })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMarketstatJson()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMarketstat({ typeid: [34] }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/marketstat")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({ headers: { "X-Bad": "a\r\nb" }, fetch: mockFetch(() => json([])).fetch });
    return expect(injecting.getMarketstatJson()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /marketstat",
      "POST /marketstat",
      "GET /marketstat/json",
      "POST /marketstat/json",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_marketstat_json handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([SAMPLE_ENTRY]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_marketstat_json");
    if (!tool) {
      throw new Error("get_marketstat_json tool missing");
    }
    const result = await tool.handler({ typeid: [44992] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([SAMPLE_ENTRY]));
  });

  test("get_marketstat_xml handler returns the raw XML document", async () => {
    const { fetch } = mockFetch(() => xml("<eveapi />"));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_marketstat_xml", { typeid: [34] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("<eveapi />");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "rate limited" }, 429));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("post_marketstat_json", { typeid: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_marketstat_json", { typeid: [34] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
