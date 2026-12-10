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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("declares all 18 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /profiles{mediaTypeExtension}");
    expect(keys).toContain("POST /updates/create{mediaTypeExtension}");
    expect(keys).toContain("GET /updates/{id}/interactions{mediaTypeExtension}");
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getProfiles decodes the profile array and sends the bearer token", async () => {
    const profiles = [{ id: "p1", service: "twitter", default: true }];
    const { fetch, calls } = mockFetch(() => json(profiles));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getProfiles();
    expect(result).toEqual(profiles);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.bufferapp.com/1/profiles.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getPendingUpdates interpolates the path id and forwards paging params", async () => {
    const payload = { total: 1, updates: [{ id: "u1", text: "hello" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getPendingUpdates({ id: "profile-1", page: 2, count: 10, utc: true });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/1/profiles/profile-1/updates/pending.json");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("utc")).toBe("true");
  });

  test("createUpdate posts a JSON body to /updates/create", async () => {
    const payload = { success: true, buffer_count: 2, updates: [{ id: "u1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "t" });
    const result = await client.createUpdate({ body: { text: "hi", profile_ids: ["p1"], now: false } });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.bufferapp.com/1/updates/create.json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "hi", profile_ids: ["p1"], now: false });
  });

  test("getLinkShares encodes the url query parameter and honours a custom base url", async () => {
    const { fetch, calls } = mockFetch(() => json({ shares: 42 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getLinkShares({ url: "https://buffer.com/?a=1&b=2" });
    expect(result).toEqual({ shares: 42 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/links/shares.json");
    expect(url.searchParams.get("url")).toBe("https://buffer.com/?a=1&b=2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "u1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUpdate({ id: "u1" })).resolves.toEqual({ id: "u1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getProfiles()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getConfiguration()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks unsafe path parameters and non-http base urls", () => {
    const client = new OrchidClient({ baseUrl: "https://api.bufferapp.com/1" });
    expect(() =>
      client.buildUrl("/profiles/{id}{mediaTypeExtension}", { id: "../admin", mediaTypeExtension: ".json" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/user{mediaTypeExtension}", {})).toThrow("Missing required path parameter");
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/user{mediaTypeExtension}", {
        mediaTypeExtension: ".json",
      })
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_profiles handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: "p1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_profiles");
    if (!tool) {
      throw new Error("get_profiles tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"p1\"}]");
  });

  test("get_update handler validates the id schema and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_update", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_update", { id: "u1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_update forwards the parsed body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_update", { body: { text: "hello", profile_ids: ["p1"] } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "hello", profile_ids: ["p1"] });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
