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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
    expect(SDK_ENDPOINTS).toHaveLength(50);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(50);
    expect(keys).toContain("GET /v4/accounts");
    expect(keys).toContain("POST /v4/{parent}/media:startUpload");
    expect(keys).toContain("DELETE /v4/{name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists accounts with query parameters and a bearer token", async () => {
    const payload = { accounts: [{ name: "accounts/1", accountName: "Acme" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value", apiKey: "api-key" });
    const result = await client.mybusinessAccountsList({ pageSize: 5, filter: "type=USER_GROUP" });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://mybusiness.googleapis.com");
    expect(url.pathname).toBe("/v4/accounts");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("type=USER_GROUP");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expands {parent} path templates and sends JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "accounts/1/locations/2" }));
    const client = createClient({ fetch });
    await client.mybusinessAccountsLocationsCreate(
      { parent: "accounts/1", requestId: "abc", validateOnly: true },
      { locationName: "Acme" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/accounts/1/locations");
    expect(url.searchParams.get("requestId")).toBe("abc");
    expect(url.searchParams.get("validateOnly")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ locationName: "Acme" });
  });

  test("throws when a required path parameter is missing", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.expandPath("/v4/{name}", {})).toThrow("Missing path parameter: name");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.expandPath("/v4/{name}", { name: "accounts/../secret" })).toThrow("Invalid path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ chains: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.mybusinessChainsSearch({ chainDisplayName: "walmart" })).resolves.toEqual({ chains: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.mybusinessCategoriesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.mybusinessChainsGet({ name: "chains/1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.mybusinessCategoriesList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via a caller supplied signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.mybusinessAccountsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("supports paginated review listing with page tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({ reviews: [], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    await client.mybusinessAccountsLocationsReviewsList({
      parent: "accounts/1/locations/2",
      pageSize: 50,
      pageToken: "cursor",
      orderBy: "update_time desc",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/accounts/1/locations/2/reviews");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("orderBy")).toBe("update_time desc");
  });

  test("joins repeated categoryIds into a single query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ categories: [] }));
    const client = new OrchidClient({ fetch });
    await client.mybusinessCategoriesBatchGet({ categoryIds: ["gcid:1", "gcid:2"], languageCode: "en" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/categories:batchGet");
    expect(url.searchParams.get("categoryIds")).toBe("gcid:1,gcid:2");
    expect(url.searchParams.get("languageCode")).toBe("en");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v4/accounts")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(50);
    expect(new Set(keys).size).toBe(50);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("accounts list handler executes the SDK call through the mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [{ name: "accounts/9" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "mybusiness_accounts_list");
    if (!tool) {
      throw new Error("mybusiness_accounts_list tool missing");
    }
    const result = await tool.handler({ pageSize: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"accounts\":[{\"name\":\"accounts/9\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("3");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("mybusiness_chains_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("mybusiness_chains_get", { name: "chains/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(50);
    expect(server.name).toBe("apisguru-apis-googleapis.com-my-business-v4-openapi");
  });
});
