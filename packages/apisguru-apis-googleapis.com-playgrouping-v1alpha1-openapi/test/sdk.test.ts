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
    const body = typeof init?.body === "string" ? init.body : null;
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1alpha1/{appPackage}/{token}/tags:createOrUpdate",
      "POST /v1alpha1/{appPackage}/{token}:verify",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("verifyToken posts JSON to the templated verify path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "k-1" });
    const result = await client.verifyToken({
      appPackage: "apps/com.example.game",
      token: "tokens/abc",
      body: { persona: "personas/adult" },
      prettyPrint: true,
    });
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://playgrouping.googleapis.com");
    expect(url.pathname).toBe("/v1alpha1/apps%2Fcom.example.game/tokens%2Fabc:verify");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ persona: "personas/adult" });
  });

  test("createOrUpdateTags sends tags and returns the response payload", async () => {
    const tags = [
      { key: "level", int64Value: "7" },
      { key: "vip", booleanValue: true },
    ];
    const { fetch, calls } = mockFetch(() => json({ tags }));
    const client = createClient({ fetch, accessToken: "oauth-token" });
    const response = await client.createOrUpdateTags({
      appPackage: "apps/com.example",
      token: "tokens/t-1",
      body: { tags },
      alt: "json",
      quotaUser: "user-40",
    });
    expect(response.tags).toEqual(tags);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/apps%2Fcom.example/tokens%2Ft-1/tags:createOrUpdate");
    expect(url.searchParams.get("access_token")).toBe("oauth-token");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("quotaUser")).toBe("user-40");
  });

  test("omits the request body when none is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.verifyToken({ appPackage: "apps/a", token: "tokens/b" });
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.has("Content-Type")).toBe(false);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1alpha1/apps%2Fa/tokens%2Fb:verify");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({})
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.verifyToken({ appPackage: "apps/a", token: "tokens/b" })).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .verifyToken({ appPackage: "apps/a", token: "tokens/b" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.verifyToken({ appPackage: "apps/a", token: "tokens/b" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.verifyToken({ appPackage: "apps/a", token: "tokens/b" })).rejects.toThrow(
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
      client.verifyToken({ appPackage: "apps/a", token: "tokens/b" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path params", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha1/x:verify")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(safeClient.verifyToken({ appPackage: "  ", token: "tokens/b" })).rejects.toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "value\r\nInjected: 1" },
    });
    await expect(client.verifyToken({ appPackage: "apps/a", token: "tokens/b" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1alpha1/{appPackage}/{token}/tags:createOrUpdate",
      "POST /v1alpha1/{appPackage}/{token}:verify",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("verify tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "playgrouping_apps_tokens_verify");
    if (!tool) {
      throw new Error("verify tool missing");
    }
    const result = await tool.handler({
      appPackage: "apps/a",
      token: "tokens/b",
      body: { persona: "personas/p" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("token verified");
    expect(calls).toHaveLength(1);
  });

  test("tags tool handler returns updated tag summary", async () => {
    const { fetch } = mockFetch(() => json({ tags: [{ key: "alpha" }, { key: "beta" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("playgrouping_apps_tokens_tags_create_or_update", {
      appPackage: "apps/a",
      token: "tokens/b",
      body: { tags: [{ key: "alpha" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("updated tags: alpha,beta");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("playgrouping_apps_tokens_verify", { appPackage: "apps/a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("playgrouping_apps_tokens_verify", {
      appPackage: "apps/a",
      token: "tokens/b",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
