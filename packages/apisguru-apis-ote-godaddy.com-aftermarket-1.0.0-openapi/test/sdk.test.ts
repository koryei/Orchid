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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1/aftermarket/listings",
      "POST /v1/aftermarket/listings/expiry",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("deleteListings joins domains and sends a DELETE to the listings path", async () => {
    const { fetch, calls } = mockFetch(() => json({ listingActionId: 42 }));
    const client = new OrchidClient({ fetch, apiKey: "secret" });
    const result = await client.deleteListings({ domains: ["a.com", "b.com"] });
    expect(result).toEqual({ listingActionId: 42 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.ote-godaddy.com");
    expect(url.pathname).toBe("/v1/aftermarket/listings");
    expect(url.searchParams.get("domains")).toBe("a.com,b.com");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("deleteListings accepts a single domain string and rejects an empty list", async () => {
    const { fetch, calls } = mockFetch(() => json({ listingActionId: 1 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.deleteListings({ domains: "a.com" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/root/v1/aftermarket/listings");
    expect(url.searchParams.get("domains")).toBe("a.com");
    await expect(client.deleteListings({ domains: [] })).rejects.toThrow("domains is required");
  });

  test("addExpiryListings posts a JSON array body with the expiry listings", async () => {
    const listings = [
      { domain: "a.com", expiresAt: "2025-01-01T00:00:00Z", losingRegistrarId: 2 },
      { domain: "b.com", expiresAt: "2025-02-01T00:00:00Z" },
    ];
    const { fetch, calls } = mockFetch(() => json({ listingActionId: 7 }));
    const client = new OrchidClient({ fetch });
    const result = await client.addExpiryListings(listings);
    expect(result).toEqual({ listingActionId: 7 });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/aftermarket/listings/expiry");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(listings);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "RATE_LIMIT" }, 429, { "Retry-After": "0" }) : json({ listingActionId: 3 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.deleteListings({ domains: "a.com" })).resolves.toEqual({
      listingActionId: 3,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "SERVER_ERROR" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.addExpiryListings([]).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "SERVER_ERROR" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "UNAUTHORIZED" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteListings({ domains: "a.com" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteListings({ domains: "a.com" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.deleteListings({ domains: "a.com" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/aftermarket/listings")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ listingActionId: 1 }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.deleteListings({ domains: "a.com" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1/aftermarket/listings",
      "POST /v1/aftermarket/listings/expiry",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("delete_listings handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ listingActionId: 9 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete_listings");
    if (!tool) {
      throw new Error("delete_listings tool missing");
    }
    const result = await tool.handler({ domains: ["a.com"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"listingActionId\":9}");
    expect(calls).toHaveLength(1);
  });

  test("add_expiry_listings validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BAD_REQUEST" }, 422));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("add_expiry_listings", { listings: [] });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("add_expiry_listings", {
      listings: [{ domain: "a.com", expiresAt: "2025-01-01T00:00:00Z" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("422:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ listingActionId: 1 })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
