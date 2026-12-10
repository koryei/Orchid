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
  body: string | undefined;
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const itemScope = { ...scope, versionSetId: "vs-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(6);
  });

  test("fillPath URI-encodes parameters and rejects missing ones", () => {
    expect(fillPath("/a/{id}", { id: "x y/z" })).toBe("/a/x%20y%2Fz");
    expect(() => fillPath("/a/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("OrchidClient", () => {
  test("listApiVersionSets builds the collection URL with $filter/$top/$skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vs-1" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listApiVersionSets({ ...scope, filter: "displayName eq 'v1'", top: 10, skip: 5 });
    expect(result.value).toEqual([{ name: "vs-1" }]);
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/apiVersionSets"
    );
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'v1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApiVersionSetEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"etag-1"' } }));
    const client = createClient({ fetch });
    const etag = await client.getApiVersionSetEntityTag(itemScope);
    expect(etag).toBe('"etag-1"');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/apiVersionSets/vs-1")).toBe(true);
  });

  test("getApiVersionSet decodes the resource body", async () => {
    const payload = { id: "/vs-1", name: "vs-1", properties: { displayName: "v1" } };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.getApiVersionSet(itemScope)).resolves.toEqual(payload);
  });

  test("createOrUpdateApiVersionSet sends the JSON body and If-Match header", async () => {
    const body = { properties: { displayName: "v2", versioningScheme: "Segment" } };
    const { fetch, calls } = mockFetch(() => json({ name: "vs-1" }, 200, { ETag: '"new"' }));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateApiVersionSet({ ...itemScope, ifMatch: '"old"' }, body);
    expect(created).toEqual({ name: "vs-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"old"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateApiVersionSet resolves on 204 and deleteApiVersionSet resolves on 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.updateApiVersionSet(itemScope, { properties: { displayName: "v3" } })).resolves.toBeUndefined();
    await expect(client.deleteApiVersionSet({ ...itemScope, ifMatch: '"etag"' })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe('"etag"');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApiVersionSets(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getApiVersionSet(itemScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteApiVersionSet(itemScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getApiVersionSet(itemScope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getApiVersionSet(itemScope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/apiVersionSets")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getApiVersionSet(itemScope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(6);
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "vs-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_api_version_sets");
    if (!tool) {
      throw new Error("list_api_version_sets tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"vs-1"}]}');
  });

  test("write tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "vs-1" }) : json({ error: "bad request" }, 400)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_or_update_api_version_set", { ...itemScope, body: "nope" });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("create_or_update_api_version_set", {
      ...itemScope,
      body: { properties: { displayName: "v1" } },
    });
    expect(created.isError).toBeUndefined();
    const failure = await server.callTool("update_api_version_set", {
      ...itemScope,
      body: { properties: { displayName: "v2" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH"]);
  });

  test("delete and entity tag handlers return structured results", async () => {
    const { fetch } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: '"tag"' } })
        : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tag = await server.callTool("get_api_version_set_entity_tag", itemScope);
    expect(tag.content[0]?.text).toBe('{"etag":"\\"tag\\""}');
    const deleted = await server.callTool("delete_api_version_set", itemScope);
    expect(deleted.content[0]?.text).toBe('{"deleted":true}');
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toContain("azure-apimanagement");
  });
});
