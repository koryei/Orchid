import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IblClient,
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

const PID = "b00b0b0b";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(30);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /atoz/{letter}/programmes");
    expect(keys).toContain("GET /channels/{channel}/schedule/{date}");
    expect(keys).toContain("GET /schema/ibl.json");
    expect(keys).toContain("GET /user/watching");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IblClient", () => {
  test("status calls the base URL and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ ibl: { status: "ok" } }));
    const client = new IblClient({ fetch });
    const result = await client.status();
    expect(result).toEqual({ ibl: { status: "ok" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://ibl.api.bbci.co.uk/ibl/v1/status");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ ibl: {} }));
    const client = createClient({ fetch });
    await client.channelSchedule("bbc one", "2024-01-02", {
      lang: "en",
      rights: "web",
      availability: "available",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ibl/v1/channels/bbc%20one/schedule/2024-01-02");
    expect(url.searchParams.get("lang")).toBe("en");
    expect(url.searchParams.get("rights")).toBe("web");
    expect(url.searchParams.get("availability")).toBe("available");
  });

  test("repeated mixin values are appended and the api key is injected", async () => {
    const { fetch, calls } = mockFetch(() => json({ ibl: {} }));
    const client = new IblClient({ fetch, apiKey: "secret", baseUrl: "https://example.test/api/" });
    await client.channelHighlights("cbbc", { mixin: ["live", "promotions"], live: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/channels/cbbc/highlights");
    expect(url.searchParams.getAll("mixin")).toEqual(["live", "promotions"]);
    expect(url.searchParams.get("live")).toBe("true");
    expect(url.searchParams.get("api_key")).toBe("secret");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ibl: {} }));
    const client = new IblClient({ fetch });
    await client.search({ q: "doctor who", lang: undefined, rights: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["q"]);
    expect(url.searchParams.get("q")).toBe("doctor who");
  });

  test("buildUrl rejects missing path parameters", () => {
    const client = new IblClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/programmes/{pid}")).toThrow("Missing path parameter: pid");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ibl: {} })
    );
    const client = new IblClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.categories()).resolves.toEqual({ ibl: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new IblClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.regions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 404));
    const client = new IblClient({ fetch, maxRetries: 3 });
    await expect(client.episode(PID)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IblClient({ fetch, maxRetries: 0 });
    await expect(client.schema()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new IblClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.status({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new IblClient({ baseUrl: "ftp://example.test" }).buildUrl("/status")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ ibl: {} }));
    const client = new IblClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.status()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema, executable tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("status tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ ibl: { status: "ok" } }));
    const tools = createMcpTools(new IblClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "status");
    if (!tool) {
      throw new Error("status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ibl\":{\"status\":\"ok\"}}");
  });

  test("channel schedule tool validates input and forwards path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ibl: {} }));
    const server = createMcpServer(new IblClient({ fetch }));
    const invalid = await server.callTool("channel_schedule", { channel: "bbc-one" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("channel_schedule", {
      channel: "bbc-one",
      date: "2024-05-06",
      lang: "en",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ibl/v1/channels/bbc-one/schedule/2024-05-06");
    expect(url.searchParams.get("lang")).toBe("en");
  });

  test("episode tool reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new IblClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("episode", { pid: PID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new IblClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
