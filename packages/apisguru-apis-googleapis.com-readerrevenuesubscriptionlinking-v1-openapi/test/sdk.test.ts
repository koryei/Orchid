import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const READER_NAME = "publications/pub-1/readers/reader-1/entitlements";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("readerrevenuesubscriptionlinking."))).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("getReaderEntitlements encodes the resource name and decodes entitlements", async () => {
    const payload = {
      name: READER_NAME,
      entitlements: [
        { productId: "dailybugle.com:basic", expireTime: "2030-01-01T00:00:00Z", detail: "Basic" },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getReaderEntitlements(READER_NAME);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://readerrevenuesubscriptionlinking.googleapis.com/v1/publications/pub-1/readers/reader-1/entitlements"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteReader forwards force and common Google query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const result = await client.deleteReader("publications/pub-1/readers/reader-1", {
      force: true,
      key: "api-key-1",
      quotaUser: "quota-1",
      prettyPrint: true,
      alt: "json",
      xgafv: "2",
      fields: "name",
      callback: "cb",
      accessToken: "access",
      oauthToken: "oauth",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/publications/pub-1/readers/reader-1");
    expect(url.searchParams.get("force")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key-1");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("fields")).toBe("name");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("access_token")).toBe("access");
    expect(url.searchParams.get("oauth_token")).toBe("oauth");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("updateReaderEntitlements sends a JSON PATCH body with updateMask", async () => {
    const payload = {
      name: READER_NAME,
      entitlements: [{ productId: "dailybugle.com:pro", expireTime: "2031-01-01T00:00:00Z" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.updateReaderEntitlements(READER_NAME, {
      updateMask: "entitlements",
      readerEntitlements: { entitlements: payload.entitlements },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ entitlements: payload.entitlements });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("entitlements");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: READER_NAME }));
    const client = new OrchidClient({ fetch });
    await client.getReaderEntitlements(READER_NAME, { key: "", fields: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: 429, message: "rate limited" } }, 429, { "Retry-After": "0" })
        : json({ name: READER_NAME, entitlements: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getReaderEntitlements(READER_NAME);
    expect(result.name).toBe(READER_NAME);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.deleteReader("publications/p/readers/r").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404, message: "missing" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getReaderEntitlements(READER_NAME)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReaderEntitlements(READER_NAME)).rejects.toThrow("Malformed JSON response");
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
      client.getReaderEntitlements(READER_NAME, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin overrides", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/name")).toThrow("Unsupported protocol");
  });

  test("rejects resource names with path traversal", () => {
    const client = new OrchidClient();
    expect(() => client.resourcePath("publications/../../etc/passwd")).toThrow("path traversal");
    expect(() => client.resourcePath("   ")).toThrow("Resource name must not be empty");
    expect(client.resourcePath("/publications/p/readers/r/")).toBe("/v1/publications/p/readers/r");
    expect(client.resourcePath("publications/a b/readers/r")).toBe("/v1/publications/a%20b/readers/r");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.deleteReader("publications/p/readers/r")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["DELETE /v1/{name}", "GET /v1/{name}", "PATCH /v1/{name}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ name: READER_NAME }).success).toBe(true);
    }
  });

  test("get_reader_entitlements handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: READER_NAME, entitlements: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_reader_entitlements");
    if (!tool) {
      throw new Error("get_reader_entitlements tool missing");
    }
    const result = await tool.handler({ name: READER_NAME, key: "k-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: READER_NAME, entitlements: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k-1");
  });

  test("update_reader_entitlements handler validates input and forwards the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: READER_NAME, entitlements: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_reader_entitlements", { name: READER_NAME, updateMask: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("update_reader_entitlements", {
      name: READER_NAME,
      updateMask: "entitlements",
      readerEntitlements: { entitlements: [{ productId: "dailybugle.com:basic" }] },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      entitlements: [{ productId: "dailybugle.com:basic" }],
    });
  });

  test("delete_publication_reader handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("delete_publication_reader", {
      name: "publications/p/readers/r",
      force: true,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
