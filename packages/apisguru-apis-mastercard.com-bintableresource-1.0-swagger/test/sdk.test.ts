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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /binlisting"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBinListing decodes the BIN table payload from /binlisting", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "042410000000000000004241099999" }));
    const client = new OrchidClient({ fetch });
    const listing = await client.getBinListing();
    expect(listing.data).toBe("042410000000000000004241099999");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.mastercard.com/fraud/mtf/bintable/v1/binlisting");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the OAuth bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "001234" }));
    const client = createClient({ fetch, accessToken: "oauth-token" });
    await client.getBinListing();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "001234" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.example.test/mtf/v1/" });
    await client.getBinListing();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sandbox.example.test");
    expect(url.pathname).toBe("/mtf/v1/binlisting");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: "001234" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBinListing()).resolves.toEqual({ data: "001234" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBinListing().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses and exposes the NoResource body", async () => {
    const body = { ReasonCode: "RESOURCE_UNKOWN", Source: "System", description: "Resource not found", recoverable: false };
    const { fetch, calls } = mockFetch(() => json(body, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getBinListing().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBinListing()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects payloads missing the required data field", async () => {
    const { fetch } = mockFetch(() => json({ unexpected: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBinListing()).rejects.toThrow("Unexpected BIN table payload");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBinListing({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/binlisting")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => json({ data: "001234" }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getBinListing()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /binlisting"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("get_bin_listing handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: "001234" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_bin_listing");
    if (!tool) {
      throw new Error("get_bin_listing tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"data\":\"001234\"}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ description: "Resource not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_bin_listing", { extra: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_bin_listing", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ data: "001234" })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
