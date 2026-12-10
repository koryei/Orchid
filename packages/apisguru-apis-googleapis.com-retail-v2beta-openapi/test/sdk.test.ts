import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RetailClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const bodyText = typeof init?.body === "string" ? init.body : null;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: bodyText,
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
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v2beta/{parent}/catalogs");
    expect(keys).toContain("POST /v2beta/{placement}:search");
    expect(keys).toContain("DELETE /v2beta/{name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("retail."))).toBe(true);
  });
});

describe("RetailClient", () => {
  test("listCatalogs requests the catalog collection with query parameters", async () => {
    const payload = { catalogs: [{ name: "projects/1/locations/global/catalogs/default_catalog" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RetailClient({ fetch });
    const result = await client.listCatalogs("projects/1/locations/global", {
      query: { pageSize: 5, pageToken: "next" },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://retail.googleapis.com");
    expect(url.pathname).toBe("/v2beta/projects/1/locations/global/catalogs");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("search sends the JSON body with bearer auth and API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch, accessToken: "token-1", apiKey: "api-key" });
    await client.search("projects/1/locations/global/catalogs/default_catalog/servingConfigs/default", {
      query: "shoes",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v2beta/projects/1/locations/global/catalogs/default_catalog/servingConfigs/default:search"
    );
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "shoes" });
  });

  test("call resolves an operation id through the manifest", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = new RetailClient({ fetch });
    const result = await client.call("retail.projects.operations.get", {
      path: { name: "projects/1/locations/global/catalogs/default/operations/1" },
    });
    expect(result).toEqual({ name: "operations/1", done: true });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v2beta/projects/1/locations/global/catalogs/default/operations/1"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ catalogs: [] })
    );
    const client = new RetailClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCatalogs("projects/1/locations/global")).resolves.toEqual({ catalogs: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new RetailClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCatalogs("projects/1/locations/global").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: "denied" }, 401));
    const client = new RetailClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(
      client.listProducts("projects/1/locations/global/catalogs/default/branches/0")
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new RetailClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listCatalogs("projects/1/locations/global")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters, missing parameters and non-http base URLs", () => {
    const client = new RetailClient({ baseUrl: "https://retail.googleapis.com/" });
    expect(() => client.buildUrl("/v2beta/{name}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v2beta/{name}", { name: "../admin" })).toThrow("Unsafe path parameter");
    expect(() => new RetailClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v2beta/x")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("/v2beta/{name}", { name: "a b" }).pathname).toBe("/v2beta/a%20b");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RetailClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listCatalogs("projects/1/locations/global", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK call behind the tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ products: [], nextPageToken: "" }));
    const tools = createMcpTools(new RetailClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "projects_locations_catalogs_branches_products_list"
    );
    if (!tool) {
      throw new Error("product list tool missing");
    }
    const result = await tool.handler({
      parent: "projects/1/locations/global/catalogs/default/branches/0",
      query: { pageSize: 2 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"products":[],"nextPageToken":""}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v2beta/projects/1/locations/global/catalogs/default/branches/0/products"
    );
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 401));
    const server = createMcpServer(new RetailClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("projects_locations_catalogs_list", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_locations_catalogs_list", {
      parent: "projects/1/locations/global",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools and default server surface errors consistently", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new RetailClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-googleapis.com-retail-v2beta-openapi");
    expect(MCP_SERVER.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
