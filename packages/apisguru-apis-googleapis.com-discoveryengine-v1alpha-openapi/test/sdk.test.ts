import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, pathParamsOf, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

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
    expect(SDK_ENDPOINTS).toHaveLength(44);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(44);
    expect(keys).toContain("GET /v1alpha/{dataStore}:completeQuery");
    expect(keys).toContain("GET /v1alpha/{name}");
    expect(keys).toContain("DELETE /v1alpha/{name}");
    expect(keys).toContain("PATCH /v1alpha/{name}");
    expect(keys).toContain("POST /v1alpha/{servingConfig}:search");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("extracts templated path parameters", () => {
    expect(pathParamsOf("/v1alpha/{parent}/documents")).toEqual(["parent"]);
    expect(pathParamsOf("/v1alpha/{siteSearchEngine}:recrawlUris")).toEqual(["siteSearchEngine"]);
    expect(pathParamsOf("/v1alpha/{name}/operations")).toEqual(["name"]);
  });
});

describe("OrchidClient", () => {
  test("call() resolves an operationId and forwards path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ conversations: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.call("discoveryengine.projects.locations.dataStores.conversations.list", {
      pathParams: { parent: "projects/p/locations/global/collections/c/dataStores/d" },
      query: { pageSize: 5, orderBy: "update_time desc" },
    });
    expect(result).toEqual({ conversations: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/global/collections/c/dataStores/d/conversations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("orderBy")).toBe("update_time desc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() sends a JSON body for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = createClient({ fetch });
    await client.call("discoveryengine.projects.locations.dataStores.schemas.create", {
      pathParams: { parent: "projects/p/locations/l/collections/c/dataStores/d" },
      query: { schemaId: "s1" },
      body: { jsonSchema: "{\"type\":\"object\"}" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ jsonSchema: "{\"type\":\"object\"}" });
  });

  test("call() rejects an unknown operationId", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("discoveryengine.nope")).rejects.toThrow("Unknown operationId");
  });

  test("fillPath encodes segments and preserves the hierarchy", () => {
    const client = new OrchidClient();
    expect(client.fillPath("/v1alpha/{name}", { name: "projects/p/locations/l" })).toBe(
      "/v1alpha/projects/p/locations/l"
    );
    expect(client.fillPath("/v1alpha/{name}", { name: "a b/c d" })).toBe("/v1alpha/a%20b/c%20d");
    expect(() => client.fillPath("/v1alpha/{name}", {})).toThrow("Missing path parameter: name");
  });

  test("omits undefined, null and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.request("GET", "/v1alpha/{parent}/documents", {
      query: { filter: "", pageToken: undefined, pageSize: null, alt: "json" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.entries()]).toEqual([["alt", "json"]]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GET", "/v1alpha/{name}/operations")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/v1alpha/{name}").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GET", "/v1alpha/{name}")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GET", "/v1alpha/{name}")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request("GET", "/v1alpha/{name}", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha/{name}")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.request("GET", "/v1alpha/{name}")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((spec) => `${spec.method} ${spec.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(toolName("discoveryengine.projects.locations.dataStores.completeQuery")).toBe(
      "projects_locations_data_stores_complete_query"
    );
    expect(names).toContain("projects_locations_data_stores_serving_configs_search");
  });

  test("complete query handler executes the SDK call with query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ querySuggestions: [{ suggestion: "jazz" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/v1alpha/{dataStore}:completeQuery");
    if (!tool) {
      throw new Error("completeQuery tool missing");
    }
    const result = await tool.handler({
      dataStore: "projects/p/locations/global/collections/c/dataStores/d",
      query: "jaz",
      includeTailSuggestions: true,
      userPseudoId: "visitor-1",
      alt: "json",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"querySuggestions\":[{\"suggestion\":\"jazz\"}]}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/global/collections/c/dataStores/d:completeQuery");
    expect(url.searchParams.get("query")).toBe("jaz");
    expect(url.searchParams.get("includeTailSuggestions")).toBe("true");
    expect(url.searchParams.get("userPseudoId")).toBe("visitor-1");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("schema validation rejects wrong types and missing path params", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const wrongType = await server.callTool("projects_locations_data_stores_conversations_list", {
      parent: "projects/p",
      pageSize: "many",
    });
    expect(wrongType.isError).toBe(true);
    const missingPath = await server.callTool("projects_locations_data_stores_conversations_list", {});
    expect(missingPath.isError).toBe(true);
  });

  test("user events write handler forwards the body verbatim", async () => {
    const { fetch, calls } = mockFetch(() => json({ eventType: "search" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_locations_data_stores_user_events_write", {
      parent: "projects/p/locations/l/collections/c/dataStores/d",
      body: { eventType: "search", userPseudoId: "u1" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ eventType: "search", userPseudoId: "u1" });
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("projects_operations_get", { name: "operations/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(44);
  });
});
