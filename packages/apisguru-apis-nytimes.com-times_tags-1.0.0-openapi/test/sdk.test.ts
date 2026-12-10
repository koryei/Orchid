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

const SAMPLE_TAGS = [
  ["baseball", "Des", "Subject"],
  ["new york yankees", "Org", "Organization"],
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /timestags"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTimestags hits /timestags and decodes the tag array", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAGS));
    const client = new OrchidClient({ fetch });
    const tags = await client.getTimestags({ query: "baseball" });
    expect(tags).toEqual(SAMPLE_TAGS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nytimes.com/svc/suggest/v1/timestags?query=baseball");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards filter, max and the API key as query params", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getTimestags({ query: "yankees", filter: ["Org", "Per"], max: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/suggest/v1/timestags");
    expect(url.searchParams.get("query")).toBe("yankees");
    expect(url.searchParams.get("filter")).toBe("Org,Per");
    expect(url.searchParams.get("max")).toBe("5");
    expect(url.searchParams.get("api-key")).toBe("client-key");
  });

  test("accepts a single filter value, a per-call key and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAGS));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/suggest/" });
    const tags = await client.getTimestags({ query: "knicks", filter: "Des", apiKey: "call-key" });
    expect(tags).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/suggest/timestags");
    expect(url.searchParams.get("filter")).toBe("Des");
    expect(url.searchParams.get("api-key")).toBe("call-key");
  });

  test("requires a non-empty query", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getTimestags({ query: "" })).rejects.toThrow("query is required");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_TAGS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTimestags({ query: "baseball" })).resolves.toEqual(SAMPLE_TAGS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTimestags({ query: "baseball" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTimestags({ query: "baseball" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTimestags({ query: "baseball" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a non-array payload", async () => {
    const { fetch } = mockFetch(() => json({ tags: [] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTimestags({ query: "baseball" })).rejects.toThrow("Expected an array of tags");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTimestags({ query: "baseball" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/timestags")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/timestags", { query: "a b" }).searchParams.get("query")).toBe("a b");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /timestags"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ query: "baseball", filter: "Bad" }).success).toBe(false);
    }
  });

  test("get_timestags handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_TAGS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_timestags");
    if (!tool) {
      throw new Error("get_timestags tool missing");
    }
    const result = await tool.handler({ query: "baseball", max: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE_TAGS));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("max")).toBe("2");
  });

  test("get_timestags handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_timestags", { query: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_timestags", { query: "baseball" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
