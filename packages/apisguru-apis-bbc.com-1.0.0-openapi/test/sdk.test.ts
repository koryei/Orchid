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

const API_PREFIX = "/nitro/api";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /programmes");
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain("GET /v1/episodes/{pid}/genre_groups/");
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listProgrammes sends query params and the API key", async () => {
    const payload = { results: { page: 1 }, pagination: {} };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listProgrammes({ q: "doctor who", page_size: 5, mixin: ["images", "titles"] });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${API_PREFIX}/programmes`);
    expect(url.searchParams.get("q")).toBe("doctor who");
    expect(url.searchParams.get("page_size")).toBe("5");
    expect(url.searchParams.getAll("mixin")).toEqual(["images", "titles"]);
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("raw brand endpoint encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: {} }));
    const client = createClient({ fetch });
    await client.getRawBrand("b006q2x0");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${API_PREFIX}/v1/brands/b006q2x0`);
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: {} }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/nitro/api/" });
    await client.listServices({ sid: ["bbc_one"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/nitro/api/services");
    expect(url.searchParams.getAll("sid")).toEqual(["bbc_one"]);
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: {} }));
    const client = new OrchidClient({ fetch });
    await client.listPeople({ q: "", page: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ results: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroups()).resolves.toEqual({ results: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ fault: { faultString: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listImages().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ fault: { faultString: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ fault: { faultString: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listItems({ q: "(" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPips()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listVersions({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/programmes")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ results: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listSchedules()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(25);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_api_definition handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ openapi: "3.0.0" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_api_definition");
    if (!tool) {
      throw new Error("get_api_definition tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"openapi\":\"3.0.0\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${API_PREFIX}/`);
  });

  test("list_programmes handler validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_programmes", { page_size: 1000 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_programmes", { q: "eastenders", page: 2, entity_type: ["episode"] });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("eastenders");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.getAll("entity_type")).toEqual(["episode"]);
  });

  test("raw tool rejects a malformed PID and accepts a valid one", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_raw_episode", { pid: "e!" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_raw_episode", { pid: "b006q2x0" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${API_PREFIX}/v1/episodes/b006q2x0`);
  });

  test("list_broadcasts handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ fault: { faultString: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_broadcasts", { q: "radio" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(25);
  });
});
