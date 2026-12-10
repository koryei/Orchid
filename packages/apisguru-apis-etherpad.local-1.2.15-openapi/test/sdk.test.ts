import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiEnvelope,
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

function envelope(data: unknown): ApiEnvelope {
  return { code: 0, message: "ok", data };
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /listAllPads");
    expect(keys).toContain("POST /listAllPads");
    expect(keys).toContain("GET /setText");
    expect(keys).toContain("POST /setText");
    expect(keys).toHaveLength(96);
    expect(
      SDK_ENDPOINTS.every(
        (e) => e.operationId.endsWith("UsingGET") || e.operationId.endsWith("UsingPOST")
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllPads GET decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ padIDs: ["a", "b"] })));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllPads.get();
    expect(result.data).toEqual({ padIDs: ["a", "b"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://etherpad.local/listAllPads");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createPad POST forwards query params and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope(null)));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.createPad.post({ padID: "demo", text: "hello world" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/createPad");
    expect(url.searchParams.get("padID")).toBe("demo");
    expect(url.searchParams.get("text")).toBe("hello world");
    expect(url.searchParams.get("apikey")).toBe("secret-key");
  });

  test("getText GET keeps the custom base path and omits empty params", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ text: "abc" })));
    const client = new OrchidClient({ fetch, baseUrl: "http://pads.mro.name/api/1.2.15/" });
    const result = await client.getText.get({ padID: "demo", rev: undefined });
    expect(result.data).toEqual({ text: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://pads.mro.name");
    expect(url.pathname).toBe("/api/1.2.15/getText");
    expect(url.searchParams.get("padID")).toBe("demo");
    expect(url.searchParams.has("rev")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(envelope("ok"))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.checkToken.get();
    expect(result).toEqual(envelope("ok"));
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStats.post().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "no or wrong API key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deletePad.get({ padID: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllGroups.get()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getStats.get(undefined, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and traversal paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/listAllPads")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "http://example.test" });
    expect(() => safe.buildUrl("/../etc/passwd")).toThrow("Unsafe path");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(96);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all_pads handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(envelope({ padIDs: ["pad1"] })));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_all_pads" && entry.method === "GET");
    if (!tool) {
      throw new Error("list_all_pads tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(envelope({ padIDs: ["pad1"] })));
  });

  test("set_text handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "no such pad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("set_text", { unknownParam: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("set_text", { padID: "demo", text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(envelope(null))).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(96);
  });
});
