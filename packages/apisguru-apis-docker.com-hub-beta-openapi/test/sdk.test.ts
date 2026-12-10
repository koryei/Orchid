import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const ENDPOINT_COUNT = 28;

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

function empty(status: number): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_COUNT);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(ENDPOINT_COUNT);
    expect(keys).toContain("GET /v2/access-tokens");
    expect(keys).toContain("HEAD /v2/namespaces/{namespace}/repositories/{repository}/tags");
    expect(keys).toContain("PUT /v2/scim/2.0/Users/{id}");
    expect(keys).toContain("POST /v2/users/2fa-login");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("MCP tools expose the same method/path pairs as the SDK manifest", () => {
    const sdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcp = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcp).toEqual(sdk);
  });
});

describe("OrchidClient", () => {
  test("listAccessTokens forwards pagination query parameters", async () => {
    const payload = { count: 1, active_count: 1, next: null, previous: null, results: [{ uuid: "abc" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAccessTokens({ page: 2, page_size: 25 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://hub.docker.com");
    expect(url.pathname).toBe("/v2/access-tokens");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("page_size")).toBe("25");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAccessToken posts a JSON body with the documented content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: "t-1", token_label: "ci", scopes: ["repo:read"] }, 201));
    const client = createClient({ fetch });
    const created = await client.createAccessToken({ token_label: "ci", scopes: ["repo:read"] });
    expect(created.uuid).toBe("t-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ token_label: "ci", scopes: ["repo:read"] });
  });

  test("path parameters are substituted and encoded per endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "latest" }));
    const client = new OrchidClient({ fetch });
    await client.getRepositoryTag({ namespace: "library", repository: "alpine", tag: "3.20" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/namespaces/library/repositories/alpine/tags/3.20");
    await client.deleteImages("my org", { dry_run: true });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2/namespaces/my%20org/delete-images");
    expect(calls[1]?.method).toBe("POST");
  });

  test("deleteAccessToken resolves on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAccessToken("uuid-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/access-tokens/uuid-1");
  });

  test("HEAD helpers report existence as a boolean", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => empty(call === 1 ? 200 : 404));
    const client = new OrchidClient({ fetch });
    await expect(client.checkRepositoryTag({ namespace: "a", repository: "b", tag: "c" })).resolves.toBe(true);
    await expect(client.checkRepositoryTags({ namespace: "a", repository: "b" })).resolves.toBe(false);
    expect(calls.map((call) => call.method)).toEqual(["HEAD", "HEAD"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "rate limit" }, 429, { "Retry-After": "0" }) : json({ count: 0, results: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRepositoryTags({ namespace: "a", repository: "b" })).resolves.toEqual({
      count: 0,
      results: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and parsed body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOrgSettings("acme").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAccessToken("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listScimSchemas()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    expect(() => client.buildUrl("/v2/access-tokens/{uuid}", { uuid: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listScimUsers()).rejects.toThrow("Invalid CRLF sequence in header value");
    const plain = new OrchidClient({ fetch });
    expect(() => plain.buildUrl("/v2/orgs/{name}/settings", { name: "a/b" })).toThrow("Unsafe path parameter");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/access-tokens")).toThrow("Unsupported protocol");
  });

  test("forwards the caller abort signal to the request", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listScimSchemas({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("every tool has a strict Zod schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINT_COUNT);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_key: true }).success).toBe(false);
    }
    const server = createMcpServer(new OrchidClient());
    expect(server.listTools()).toHaveLength(ENDPOINT_COUNT);
    expect(server.name).toBe("apisguru-apis-docker.com-hub-beta-openapi");
  });

  test("list_access_tokens handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 1, results: [{ uuid: "u1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_access_tokens");
    if (!tool) {
      throw new Error("list_access_tokens tool missing");
    }
    const result = await tool.handler({ page: 1, page_size: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"count":1,"results":[{"uuid":"u1"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page_size")).toBe("10");
  });

  test("delete_access_token handler reports the deleted UUID", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_access_token", { uuid: "abc-123" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted abc-123");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("login handler validates input and posts credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "jwt-token" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("login", { username: "me" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("login", { username: "me", password: "secret" });
    expect(ok.content[0]?.text).toBe('{"token":"jwt-token"}');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "me", password: "secret" });
  });

  test("update_org_settings handler forwards the restricted images payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ restricted_images: { enabled: true } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_org_settings", {
      name: "acme",
      restricted_images: { enabled: true, allow_official_images: true, allow_verified_publishers: false },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      restricted_images: { enabled: true, allow_official_images: true, allow_verified_publishers: false },
    });
  });

  test("HTTP failures become tool error results", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_org_settings", { name: "acme" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
