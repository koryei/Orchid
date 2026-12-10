import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /tyk/apis/");
    expect(keys).toContain("POST /tyk/apis/");
    expect(keys).toContain("DELETE /tyk/apis/{apiID}");
    expect(keys).toContain("GET /tyk/apis/{apiID}");
    expect(keys).toContain("PUT /tyk/apis/{apiID}");
    expect(keys).toContain("GET /tyk/health/");
    expect(keys).toContain("GET /tyk/keys/");
    expect(keys).toContain("POST /tyk/keys/create");
    expect(keys).toContain("DELETE /tyk/keys/{keyId}");
    expect(keys).toContain("POST /tyk/keys/{keyId}");
    expect(keys).toContain("PUT /tyk/keys/{keyId}");
    expect(keys).toContain("POST /tyk/oauth/authorize-client/");
    expect(keys).toContain("POST /tyk/oauth/clients/create");
    expect(keys).toContain("GET /tyk/oauth/clients/{apiId}");
    expect(keys).toContain("DELETE /tyk/oauth/clients/{apiId}/{clientId}");
    expect(keys).toContain("DELETE /tyk/oauth/refresh/{keyId}");
    expect(keys).toContain("GET /tyk/reload/");
    expect(keys).toContain("GET /tyk/reload/group");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApis sends the shared secret and decodes the definition list", async () => {
    const { fetch, calls } = mockFetch(() => json([{ api_id: "a1", name: "Demo" }]));
    const client = new OrchidClient({ fetch, secret: "s3cret" });
    const apis = await client.listApis();
    expect(apis).toEqual([{ api_id: "a1", name: "Demo" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://tyk.local/tyk/apis/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-tyk-authorization")).toBe("s3cret");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createApi posts the definition as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok", action: "updated", key: "a1" }));
    const client = createClient({ fetch });
    const res = await client.createApi({ name: "Demo", api_id: "a1" });
    expect(res.action).toBe("updated");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Demo", api_id: "a1" });
  });

  test("path parameters are URL-encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://gw.example.test/" });
    await client.getApi("api/with space");
    await client.getHealth("a1");
    await client.listKeys("a1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tyk/apis/api%2Fwith%20space");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api_id")).toBe("a1");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("api_id")).toBe("a1");
  });

  test("key lifecycle: create, add, update and delete hit the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.createKey({ rate: 10 }, { suppressReset: 1 });
    await client.addKey("k1", { rate: 5 });
    await client.updateKey("k1", { rate: 7 }, { apiId: "a1" });
    await client.deleteKey("k1", "a1");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /tyk/keys/create",
      "POST /tyk/keys/k1",
      "PUT /tyk/keys/k1",
      "DELETE /tyk/keys/k1",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("suppress_reset")).toBe("1");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("api_id")).toBe("a1");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("api_id")).toBe("a1");
  });

  test("authorizeClient posts an url-encoded form", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "abc", token_type: "bearer" }));
    const client = new OrchidClient({ fetch });
    const res = await client.authorizeClient({
      response_type: "code",
      client_id: "c1",
      redirect_uri: "https://app.test/cb",
      key_rules: "{}",
    });
    expect(res.code).toBe("abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toContain("client_id=c1");
  });

  test("oauth client endpoints and reload endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ client_id: "c1" }));
    const client = new OrchidClient({ fetch });
    await client.createOAuthClient({ api_id: "a1" });
    await client.listOAuthClients("a1");
    await client.deleteOAuthClient("a1", "c1");
    await client.revokeRefreshToken("r1", "a1");
    await client.reload();
    await client.reloadGroup();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /tyk/oauth/clients/create",
      "GET /tyk/oauth/clients/a1",
      "DELETE /tyk/oauth/clients/a1/c1",
      "DELETE /tyk/oauth/refresh/r1",
      "GET /tyk/reload/",
      "GET /tyk/reload/group",
    ]);
    expect(new URL(calls[3]?.url ?? "").searchParams.get("apiID")).toBe("a1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.reload()).resolves.toEqual({ status: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.reload().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad secret" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listApis()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.reload()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.reload({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tyk/reload/")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "http://tyk.local" });
    const sneaky = safe.buildUrl("//evil.test/tyk/reload/");
    expect(sneaky.origin).toBe("http://tyk.local");
    expect(sneaky.pathname).toBe("//evil.test/tyk/reload/");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch, headers: { "x-test": "ok\r\nx-evil: 1" } });
    await expect(client.reload()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_apis handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ api_id: "a1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_apis");
    if (!tool) {
      throw new Error("list_apis tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"api_id\":\"a1\"}]");
  });

  test("get_api handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_api", { apiID: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_api", { apiID: "a1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_key forwards the session and suppress_reset", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok", action: "create" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_key", { session: { rate: 3 }, suppress_reset: 1 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("suppress_reset")).toBe("1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ rate: 3 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
