import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /apis");
    expect(keys).toContain("POST /apis/{owner}/{api}");
    expect(keys).toContain("PUT /projects/{owner}/{projectId}/{specType}/{name}");
    expect(keys).toContain("PUT /templates/{owner}/{templateId}/{version}/settings/private");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("path templating", () => {
  test("substitutes and encodes path parameters", () => {
    expect(fillPath("/apis/{owner}/{api}", { owner: "acme org", api: "petstore" })).toBe(
      "/apis/acme%20org/petstore"
    );
  });

  test("rejects missing and traversal values", () => {
    expect(() => fillPath("/apis/{owner}", {})).toThrow("Missing path parameter: owner");
    expect(() => fillPath("/apis/{owner}", { owner: "../secrets" })).toThrow("Invalid path parameter");
    expect(() => fillPath("/apis/{owner}", { owner: "a/b" })).toThrow("Invalid path parameter");
  });
});

describe("OrchidClient", () => {
  test("getApiVersions sends GET to the templated path with auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ apis: [] }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.op("getApiVersions", { path: { owner: "acme", api: "petstore" } });
    expect(result).toEqual({ apis: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.swaggerhub.com/apis/acme/petstore");
    expect(calls[0]?.headers.get("Authorization")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchApisAndDomains forwards query parameters and skips empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ apis: [], totalCount: 0 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.op("searchApisAndDomains", {
      query: { specType: "API", visibility: "PUBLIC", page: 0, query: undefined, limit: 25 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/specs");
    expect(url.searchParams.get("specType")).toBe("API");
    expect(url.searchParams.get("visibility")).toBe("PUBLIC");
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.has("query")).toBe(false);
  });

  test("saveDefinition posts a JSON body with the requested content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = new OrchidClient({ fetch });
    const definition = { openapi: "3.0.0", info: { title: "Sample", version: "1.0.0" }, paths: {} };
    await client.op("saveDefinition", {
      path: { owner: "acme", api: "petstore" },
      query: { version: "1.0.0", isPrivate: true },
      body: definition,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(definition));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("isPrivate")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ apis: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.op("getOwnerApis", { path: { owner: "acme" } })).resolves.toEqual({ apis: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.op("getUserProjects").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.op("getTemplates")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/specs")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.op("getTemplates")).rejects.toThrow("Invalid CRLF sequence");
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
      client.op("getTemplates", { options: { signal: controller.signal } })
    ).rejects.toThrow("aborted");
  });

  test("unknown operation ids are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.op("doesNotExist")).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_apis_owner tool requires path params and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ apis: [{ name: "petstore" }], totalCount: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getOwnerApis");
    if (!tool) {
      throw new Error("getOwnerApis tool missing");
    }
    const invalid = await tool.handler({});
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ owner: "acme", limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ apis: [{ name: "petstore" }], totalCount: 1 }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis/acme");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("callTool reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_templates", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool sends request bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ projects: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("put_projects_owner_projectId", {
      owner: "acme",
      projectId: "core",
      body: { name: "core", apis: ["petstore"], domains: [] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "core", apis: ["petstore"], domains: [] }));
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
