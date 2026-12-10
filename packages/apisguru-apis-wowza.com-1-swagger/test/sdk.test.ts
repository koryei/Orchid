import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames } from "../src/mcp";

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

const LIVE_STREAMS = [
  { id: "2adffc17", name: "My Live Stream", state: "stopped" },
  { id: "99b62146", name: "Second Stream", state: "started" },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /live_streams");
    expect(keys).toContain("PUT /live_streams/{id}/start");
    expect(keys).toContain("GET /api/v1/specs");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("declares the same number of operations as the Wowza document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(104);
  });
});

describe("OrchidClient", () => {
  test("listLiveStreams decodes JSON and sends authentication headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ live_streams: LIVE_STREAMS }));
    const client = new OrchidClient({ fetch, apiKey: "api-key-123", accessKey: "access-key-456" });
    const result = await client.call<{ live_streams: typeof LIVE_STREAMS }>("GET", "/live_streams");
    expect(result.live_streams).toEqual(LIVE_STREAMS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api-sandbox.cloud.wowza.com/api/v1/live_streams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("wsc-api-key")).toBe("api-key-123");
    expect(calls[0]?.headers.get("wsc-access-key")).toBe("access-key-456");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("showLiveStream substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ live_stream: LIVE_STREAMS[0] }));
    const client = createClient({ fetch });
    await client.call("GET", "/live_streams/{id}", { pathParams: { id: "2adffc17" } });
    expect(calls[0]?.url).toBe("https://api-sandbox.cloud.wowza.com/api/v1/live_streams/2adffc17");
  });

  test("createLiveStream sends a JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ live_stream: LIVE_STREAMS[0] }));
    const client = new OrchidClient({ fetch });
    const payload = { live_stream: { name: "My New Live Stream", aspect_ratio_width: 1920 } };
    await client.call("POST", "/live_streams", { body: payload });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("deleteLiveStream tolerates a 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.call("DELETE", "/live_streams/{id}", { pathParams: { id: "abc" } })).resolves
      .toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("forwards pagination query parameters and drops empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ live_streams: [] }));
    const client = new OrchidClient({ fetch });
    await client.call("GET", "/live_streams", { query: { page: 2, per_page: 25, from: undefined } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("25");
    expect(url.searchParams.has("from")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ meta: { status: 429 } }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/transcoders")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { status: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/transcoders").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ meta: { status: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: { status: 401 } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/players")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/recordings")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("GET", "/schedules", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    expect(() => OrchidClient.fillPath("/live_streams/{id}", {})).toThrow("Missing path parameter");
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/players")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameter schemas mirror the OpenAPI templates", () => {
    expect(pathParamNames("/transcoders/{transcoder_id}/outputs/{output_id}")).toEqual([
      "transcoder_id",
      "output_id",
    ]);
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "showLiveStream");
    if (!tool) {
      throw new Error("showLiveStream tool missing");
    }
    expect(tool.inputSchema.safeParse({ id: "abc" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
  });

  test("listLiveStreams handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ live_streams: LIVE_STREAMS }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "listLiveStreams");
    if (!tool) {
      throw new Error("listLiveStreams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ live_streams: LIVE_STREAMS });
  });

  test("startLiveStream passes path parameters and query through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ live_stream: { state: "starting" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("startLiveStream", { id: "2adffc17", query: { force: "1" } });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/live_streams/2adffc17/start");
    expect(url.searchParams.get("force")).toBe("1");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ meta: { status: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("showPlayer", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("showPlayer", { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
