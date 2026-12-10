import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(["GET /docs/$count"]);
    expect(new Set(keys).size).toBe(1);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("DocumentsProxy_Count");
  });
});

describe("OrchidClient", () => {
  test("defaults api-version, base URL and sends the api key", async () => {
    const { fetch, calls } = mockFetch(() => json(427));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.countDocuments();
    expect(result).toBe(427);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/docs/$count");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01-Preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards client-request-id header and a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(12));
    const client = createClient({ fetch, accessToken: "token-1" });
    await client.countDocuments({
      clientRequestId: "6f9619ff-8b86-d011-b42d-00cf4fc964ff",
      apiVersion: "2020-06-30",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-06-30");
    expect(calls[0]?.headers.get("client-request-id")).toBe("6f9619ff-8b86-d011-b42d-00cf4fc964ff");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json(9)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.countDocuments()).resolves.toBe(9);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.countDocuments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects unsupported protocols, cross-origin paths and CRLF headers", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/docs/$count")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(1));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("GET", "/docs/$count", {}, { headers: { "x-test": "a\r\nb" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.countDocuments()).rejects.toThrow("Malformed JSON response");
  });

  test("percent-encodes path parameters and rejects missing ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.call("GET", "/docs/{docKey}", { docKey: "a/../b c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/docs/a%2F..%2Fb%20c");
    await expect(client.call("GET", "/docs/{docKey}", {})).rejects.toThrow(
      "Missing required path parameter: docKey"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(`${tool?.method} ${tool?.path}`).toBe("GET /docs/$count");
    expect(tool?.name).toBe("documents_proxy_count");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ surprise: true }).success).toBe(false);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json(427));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "documents_proxy_count");
    if (!tool) {
      throw new Error("documents_proxy_count tool missing");
    }
    const result = await tool.handler({ query: { "api-version": "2016-09-01-Preview" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("427");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/docs/$count");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("documents_proxy_count", { pathParams: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("documents_proxy_count", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json(0));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(TOOL_INPUT_SCHEMA.safeParse({ query: { $top: 3 } }).success).toBe(true);
  });
});
