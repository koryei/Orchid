import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(2);
    expect(keys).toContain("GET /search/text");
    expect(keys).toContain("GET /sounds/{soundId}");
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["searchText", "getSoundById"]);
  });

  test("fillPath substitutes placeholders and rejects missing ones", () => {
    expect(fillPath("/sounds/{soundId}", { soundId: 1234 })).toBe("/sounds/1234");
    expect(fillPath("/sounds/{soundId}", { soundId: "a b" })).toBe("/sounds/a%20b");
    expect(() => fillPath("/sounds/{soundId}", {})).toThrow("Missing path parameter: soundId");
  });
});

describe("OrchidClient", () => {
  test("searchText forwards every documented query parameter", async () => {
    const result = { count: 1, results: [{ id: 1, name: "rain" }] };
    const { fetch, calls } = mockFetch(() => json(result));
    const client = createClient({ fetch });
    await expect(
      client.searchText({
        query: "rain -thunder",
        filter: "duration:[0 TO 10]",
        sort: "duration_desc",
        groupByPack: 1,
        page: 2,
        pageSize: 25,
      })
    ).resolves.toEqual(result);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apiv2/search/text");
    expect(url.searchParams.get("query")).toBe("rain -thunder");
    expect(url.searchParams.get("filter")).toBe("duration:[0 TO 10]");
    expect(url.searchParams.get("sort")).toBe("duration_desc");
    expect(url.searchParams.get("group_by_pack")).toBe("1");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("page_size")).toBe("25");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchText omits undefined parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, results: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchText();
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getSoundById encodes the path parameter", async () => {
    const sound = { id: 42, name: "Kick", url: "https://freesound.org/s/42/" };
    const { fetch, calls } = mockFetch(() => json(sound));
    const client = new OrchidClient({ fetch });
    await expect(client.getSoundById({ soundId: 42 })).resolves.toEqual(sound);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/apiv2/sounds/42");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ detail: "throttled" }, 429, { "Retry-After": "0" })
        : json({ id: 7, name: "Snare" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSoundById({ soundId: 7 })).resolves.toEqual({ id: 7, name: "Snare" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "Not found." }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getSoundById({ soundId: 9 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ detail: "Not found." });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchText()).rejects.toThrow("Malformed JSON response");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/search/text")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchText({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.searchText()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every endpoint is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(2);
    expect(MCP_TOOLS.map((t) => t.operationId)).toEqual(["searchText", "getSoundById"]);
  });

  test("search_text handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 1, results: [{ id: 3 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_text");
    if (!tool) {
      throw new Error("search_text tool missing");
    }
    const result = await tool.handler({ query: "bird", pageSize: 5, sort: "rating_desc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"count":1,"results":[{"id":3}]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("bird");
    expect(url.searchParams.get("page_size")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("rating_desc");
  });

  test("get_sound_by_id validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_sound_by_id", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_sound_by_id", { soundId: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-freesound.org-2.0.0-swagger");
    expect(server.version).toBe("2.0.0");
  });
});
