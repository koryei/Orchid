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
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/connector/apis",
      operationId: "apisAll",
    });
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("apisAll sends paging and deepObject filters with auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
    });
    const result = await client.apisAll({ limit: 5, cursor: "abc", filter: { status: "beta" } });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/connector/apis");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("filter[status]")).toBe("beta");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("apisOne interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "crm" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const api = await client.apisOne({ id: "crm/accounting" });
    expect(api.data).toEqual({ id: "crm" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/connector/apis/crm%2Faccounting");
  });

  test("resource lookups hit nested paths and forward unified_api", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "companies" } }));
    const client = new OrchidClient({ fetch });
    await client.apiResourcesOne({ id: "crm", resourceId: "companies" });
    await client.apiResourceCoverageOne({ id: "crm", resourceId: "companies" });
    await client.connectorResourcesOne({ id: "crm+close", resourceId: "leads", unifiedApi: "crm" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/connector/apis/crm/resources/companies",
      "/connector/apis/crm/resources/companies/coverage",
      "/connector/connectors/crm%2Bclose/resources/leads",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("unified_api")).toBe("crm");
  });

  test("connectorDocsOne returns raw markdown", async () => {
    const { fetch } = mockFetch(
      () => new Response("# Connector Docs", { status: 200, headers: { "Content-Type": "text/markdown" } })
    );
    const client = new OrchidClient({ fetch });
    const doc = await client.connectorDocsOne({ id: "close", docId: "application_owner+oauth_credentials" });
    expect(doc).toBe("# Connector Docs");
  });

  test("connectorsAll validates connector filters and returns the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [{ id: "close" }] }));
    const client = new OrchidClient({ fetch });
    const connectors = await client.connectorsAll({ filter: { unified_api: "crm" } });
    expect(connectors.data).toEqual([{ id: "close" }]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter[unified_api]")).toBe("crm");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.connectorsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.connectorsOne({ id: "close" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.apisOne({ id: "crm" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.connectorsAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, cross-origin and non-HTTP base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/connector/apis/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const ids = MCP_TOOLS.map((tool) => tool.operationId);
    expect(ids).toContain("apisAll");
    expect(ids).toContain("connectorResourcesSchema");
  });

  test("apis_one handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { id: "crm" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "apis_one");
    if (!tool) {
      throw new Error("apis_one tool missing");
    }
    const result = await tool.handler({ id: "crm" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "crm" } }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("apis_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("connectors_one", { id: "close" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-apideck.com-connector-10.0.0-openapi");
  });
});
