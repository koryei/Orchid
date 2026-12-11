import { describe, expect, test } from "bun:test";
import {
  AndroidPublisherClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: (init?.body as string | null) ?? null });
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

const BASE = "https://www.googleapis.com/androidpublisher/v2/applications";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(58);
    expect(keys).toContain("POST /{packageName}/edits");
    expect(keys).toContain("POST /{packageName}/edits/{editId}:commit");
    expect(keys).toContain("GET /{packageName}/purchases/products/{productId}/tokens/{token}");
    expect(keys).toContain("POST /{packageName}/reviews/{reviewId}:reply");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("androidpublisher."))).toBe(true);
  });
});

describe("AndroidPublisherClient", () => {
  test("editsInsert posts JSON to the edit collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "edit-1", expiryTimeSeconds: "1700000000" }));
    const client = new AndroidPublisherClient({ fetch, accessToken: "tok" });
    const edit = await client.editsInsert("com.example.app", { id: "edit-1" });
    expect(edit.id).toBe("edit-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/com.example.app/edits`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{\"id\":\"edit-1\"}");
  });

  test("editsGet and editsDelete share the edit path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/edits/42") ? json({ id: "42" }) : new Response("", { status: 200 })
    );
    const client = createClient({ fetch });
    const edit = await client.editsGet("com.example.app", "42");
    expect(edit.id).toBe("42");
    await client.editsDelete("com.example.app", "42");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /androidpublisher/v2/applications/com.example.app/edits/42",
      "DELETE /androidpublisher/v2/applications/com.example.app/edits/42",
    ]);
  });

  test("expansion file operations keep their distinct HTTP verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ fileSize: "1024" }));
    const client = new AndroidPublisherClient({ fetch });
    const params = {
      packageName: "com.example.app",
      editId: "e1",
      apkVersionCode: 12,
      expansionFileType: "main" as const,
    };
    await client.editsExpansionfilesGet(params);
    await client.editsExpansionfilesPatch(params, { referencesVersion: 3 });
    await client.editsExpansionfilesUpdate(params, { referencesVersion: 4 });
    await client.editsExpansionfilesUpload(params, "binary");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/androidpublisher/v2/applications/com.example.app/edits/e1/apks/12/expansionFiles/main"
    );
  });

  test("query parameters are forwarded for paginated listings", async () => {
    const { fetch, calls } = mockFetch(() => json({ inappproduct: [] }));
    const client = new AndroidPublisherClient({ fetch });
    await client.inappproductsList("com.example.app", { maxResults: 10, token: "next" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("token")).toBe("next");
    expect(url.searchParams.has("startIndex")).toBe(false);
  });

  test("api key is appended to every request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ reviews: [] }));
    const client = new AndroidPublisherClient({ fetch, apiKey: "k-123" });
    await client.reviewsList("com.example.app", { maxResults: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new AndroidPublisherClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.editsGet("../secret", "e1")).rejects.toThrow("Unsafe path parameter");
    await expect(client.inappproductsGet("com.example.app", "a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{packageName}/edits", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the base path", () => {
    expect(() => new AndroidPublisherClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new AndroidPublisherClient({ baseUrl: "https://example.test/androidpublisher/v2/applications/" });
    expect(client.buildUrl("/{packageName}/edits", { packageName: "com.a.b" }).toString()).toBe(
      "https://example.test/androidpublisher/v2/applications/com.a.b/edits"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "ok" })
    );
    const client = new AndroidPublisherClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.editsGet("com.example.app", "e1")).resolves.toEqual({ id: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new AndroidPublisherClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.editsCommit("com.example.app", "e1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "forbidden" }, 403));
    const client = new AndroidPublisherClient({ fetch, maxRetries: 3 });
    await expect(client.reviewsGet("com.example.app", "r1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AndroidPublisherClient({ fetch, maxRetries: 0 });
    await expect(client.editsBundlesList("com.example.app", "e1")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts through the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new AndroidPublisherClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.editsTracksList("com.example.app", "e1", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new AndroidPublisherClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.editsListingsList("com.example.app", "e1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("call() dispatches arbitrary documented operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ newExpiryTimeMillis: "999" }));
    const client = new AndroidPublisherClient({ fetch });
    const result = await client.call<{ newExpiryTimeMillis?: string }>(
      "post",
      "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer",
      { packageName: "com.example.app", subscriptionId: "monthly", token: "tkn" },
      { deferralInfo: { desiredExpiryTimeMillis: "999" } }
    );
    expect(result.newExpiryTimeMillis).toBe("999");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/androidpublisher/v2/applications/com.example.app/purchases/subscriptions/monthly/tokens/tkn:defer"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("edits_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ id: "e1" }));
    const tools = createMcpTools(new AndroidPublisherClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "edits_get");
    if (!tool) {
      throw new Error("edits_get tool missing");
    }
    const result = await tool.handler({ packageName: "com.example.app", editId: "e1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"e1\"}");
  });

  test("listings_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new AndroidPublisherClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("edits_listings_get", { packageName: "com.example.app" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("edits_listings_get", {
      packageName: "com.example.app",
      editId: "e1",
      language: "../secret",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("edits_listings_get", {
      packageName: "com.example.app",
      editId: "e1",
      language: "de-AT",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("query parameters and bodies reach the wire through MCP tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new AndroidPublisherClient({ fetch }));
    await server.callTool("inappproducts_insert", {
      packageName: "com.example.app",
      autoConvertMissingPrices: true,
      body: { sku: "premium" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("autoConvertMissingPrices")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("{\"sku\":\"premium\"}");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new AndroidPublisherClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-androidpublisher-v2-openapi");
    expect(server.version).toBe("v2");
  });
});
