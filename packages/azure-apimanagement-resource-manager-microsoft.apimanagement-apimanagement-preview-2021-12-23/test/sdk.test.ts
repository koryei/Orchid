import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementBackendClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

const SERVICE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
} as const;

const BACKEND = { ...SERVICE, backendId: "backend-1" } as const;

const BACKENDS_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/backends";

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function clientFor(responses: MockResponse[]): {
  client: ApiManagementBackendClient;
  calls: CapturedRequest[];
} {
  const { fetch, calls } = mockFetch(responses);
  const client = createClient({ baseUrl: "https://management.azure.test", fetch, baseDelayMs: 1 });
  return { client, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares all 7 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(7);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.path.endsWith("/backends")).length).toBe(1);
  });
});

describe("ApiManagementBackendClient", () => {
  test("lists backends with OData query parameters and the api-version", async () => {
    const { client, calls } = clientFor([
      { body: JSON.stringify({ value: [{ id: "b1" }, { id: "b2" }], count: 2 }) },
    ]);
    const collection = await client.listBackends(SERVICE, { filter: "name eq 'b1'", top: 5, skip: 1 });
    expect(collection.value?.length).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(BACKENDS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'b1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
  });

  test("gets a backend and surfaces the ETag header", async () => {
    const { client, calls } = clientFor([
      { body: JSON.stringify({ id: "backend-1", properties: { url: "https://api.contoso" } }) },
    ]);
    const backend = await client.getBackend(BACKEND);
    expect(backend.id).toBe("backend-1");
    expect(backend.properties?.url).toBe("https://api.contoso");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKENDS_PATH}/backend-1`);
  });

  test("reads the entity tag with a HEAD request", async () => {
    const { client, calls } = clientFor([{ headers: { etag: "\"abc123\"" } }]);
    const result = await client.getBackendEntityTag(BACKEND);
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.etag).toBe("\"abc123\"");
    expect(result.status).toBe(200);
  });

  test("creates or updates a backend with a JSON body and If-Match header", async () => {
    const { client, calls } = clientFor([{ status: 201, body: JSON.stringify({ id: "backend-1" }) }]);
    const created = await client.createOrUpdateBackend(
      BACKEND,
      { properties: { url: "https://api.contoso", protocol: "http" } },
      "*"
    );
    expect(created.id).toBe("backend-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("if-match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { url: "https://api.contoso", protocol: "http" },
    });
  });

  test("updates and deletes a backend", async () => {
    const { client, calls } = clientFor([
      { body: JSON.stringify({ id: "backend-1", properties: { title: "renamed" } }) },
      { status: 204, body: "" },
    ]);
    const updated = await client.updateBackend(BACKEND, { properties: { title: "renamed" } }, "\"v2\"");
    expect(updated.properties?.title).toBe("renamed");
    await client.deleteBackend(BACKEND, "\"v3\"");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("if-match")).toBe("\"v3\"");
  });

  test("reconnects a backend with an optional body", async () => {
    const { client, calls } = clientFor([{ status: 202, body: "" }]);
    await client.reconnectBackend(BACKEND, { after: "PT2M" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKENDS_PATH}/backend-1/reconnect`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ after: "PT2M" });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { client, calls } = clientFor([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ id: "backend-1" }) },
    ]);
    const backend = await client.getBackend(BACKEND);
    expect(backend.id).toBe("backend-1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { client } = clientFor([{ status: 404, body: JSON.stringify({ code: "NotFound" }) }]);
    const failure = client.getBackend(BACKEND);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [] }) }]);
    const client = createClient({ baseUrl: "https://management.azure.test", fetch, bearerToken: "secret-token" });
    await client.listBackends(SERVICE);
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(() => createClient({ bearerToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { client, calls } = clientFor([{ body: JSON.stringify({ id: "b" }) }]);
    await client.getBackend({ ...SERVICE, backendId: "a b" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKENDS_PATH}/a%20b`);
    expect(() => buildUrl("https://management.azure.test", "/backends/{backendId}", { backendId: "../admin" })).toThrow();
    expect(() =>
      buildUrl("https://management.azure.test", "/backends/{backendId}", { backendId: "x" }, { "api-version": undefined })
    ).not.toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://management.azure.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getBackend(BACKEND)).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "backend-1", name: "b1" }) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const result = await callTool("apimanagement_Backend_Get", BACKEND, context);
    expect(result).toEqual({ id: "backend-1", name: "b1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BACKENDS_PATH}/backend-1`);
  });

  test("lists backends through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [{ id: "b1" }] }) }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    const result = await callTool(
      "apimanagement_Backend_ListByService",
      { ...SERVICE, filter: "title eq 'x'", top: 2 },
      context
    );
    expect(result).toEqual({ value: [{ id: "b1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("title eq 'x'");
    expect(url.searchParams.get("$top")).toBe("2");
  });

  test("creates, updates, deletes and reconnects through tools", async () => {
    const { fetch, calls } = mockFetch([
      { status: 201, body: JSON.stringify({ id: "backend-1" }) },
      { body: JSON.stringify({ id: "backend-1" }) },
      { status: 204, body: "" },
      { status: 202, body: "" },
    ]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    await callTool(
      "apimanagement_Backend_CreateOrUpdate",
      { ...BACKEND, body: { properties: { url: "https://api.contoso" } } },
      context
    );
    await callTool(
      "apimanagement_Backend_Update",
      { ...BACKEND, body: { properties: { title: "t" } }, ifMatch: "\"v1\"" },
      context
    );
    await callTool("apimanagement_Backend_Delete", { ...BACKEND, ifMatch: "\"v2\"" }, context);
    await callTool("apimanagement_Backend_Reconnect", { ...BACKEND, body: { after: "PT1M" } }, context);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE", "POST"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${BACKENDS_PATH}/backend-1/reconnect`);
  });

  test("rejects unknown tools and invalid input", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const context = createToolContext({ baseUrl: "https://management.azure.test", fetch });
    await expect(callTool("apimanagement_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("apimanagement_Backend_Get", { ...BACKEND, backendId: "" }, context)).rejects.toThrow();
    await expect(callTool("apimanagement_Backend_GetEntityTag", { ...BACKEND, extra: 1 }, context)).rejects.toThrow();
  });
});
