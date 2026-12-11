import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BACKEND,
  BACKEND_ID,
  BACKEND_PAGE,
  BACKEND_PARAMS,
  BACKEND_PATH,
  BACKEND_TEMPLATE,
  BACKENDS_PATH,
  BACKENDS_TEMPLATE,
  BASE_PARAMS,
  NEXT_PAGE,
  RECONNECT_PATH,
  RECONNECT_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${BACKENDS_TEMPLATE}`,
      `HEAD ${BACKEND_TEMPLATE}`,
      `GET ${BACKEND_TEMPLATE}`,
      `PUT ${BACKEND_TEMPLATE}`,
      `PATCH ${BACKEND_TEMPLATE}`,
      `DELETE ${BACKEND_TEMPLATE}`,
      `POST ${RECONNECT_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Backend_ListByService",
      "Backend_GetEntityTag",
      "Backend_Get",
      "Backend_CreateOrUpdate",
      "Backend_Update",
      "Backend_Delete",
      "Backend_Reconnect",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("backendListByService hits the backends path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.backendListByService(BASE_PARAMS);
    expect(result).toEqual(BACKEND_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(BACKENDS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards $filter, $top and $skip query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NEXT_PAGE));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    const result = await client.backendListByService({
      ...BASE_PARAMS,
      filter: "name eq 'proxybackend'",
      top: 10,
      skip: 5,
    });
    expect(result.nextLink).toBe("https://management.azure.com/next-page");
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'proxybackend'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.backendListByService(BASE_PARAMS);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
  });

  test("backendGetEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "AAAAAAA" }));
    const client = new OrchidClient({ fetch });
    const state = await client.backendGetEntityTag(BACKEND_PARAMS);
    expect(state.status).toBe(200);
    expect(state.etag).toBe("AAAAAAA");
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(BACKEND_PATH);
  });

  test("backendGet returns the backend contract", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch });
    const result = await client.backendGet(BACKEND_PARAMS);
    expect(result).toEqual(BACKEND);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(BACKEND_PATH);
  });

  test("backendCreateOrUpdate sends the JSON body with If-Match when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 200, { ETag: "BBBBBBB" }));
    const client = new OrchidClient({ fetch });
    const result = await client.backendCreateOrUpdate({ ...BACKEND_PARAMS, ifMatch: "*", body: BACKEND });
    expect(result).toEqual(BACKEND);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BACKEND);
  });

  test("backendCreateOrUpdate omits If-Match when not provided", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 201));
    const client = new OrchidClient({ fetch });
    await client.backendCreateOrUpdate({ ...BACKEND_PARAMS, body: BACKEND });
    expect(calls[0]?.headers.has("If-Match")).toBe(false);
  });

  test("backendUpdate sends a PATCH with If-Match and the update body", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch });
    const body = { properties: { title: "updated", url: "https://backendname2644/" } };
    await client.backendUpdate({ ...BACKEND_PARAMS, ifMatch: "AAAAAAA", body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("AAAAAAA");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("backendDelete sends If-Match and tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.backendDelete({ ...BACKEND_PARAMS, ifMatch: "*" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url.pathname).toBe(BACKEND_PATH);
  });

  describe("backendReconnect", () => {
    test("posts the reconnect body", async () => {
      const { fetch, calls } = mockFetch(() => empty(202));
      const client = new OrchidClient({ fetch });
      await client.backendReconnect({ ...BACKEND_PARAMS, body: { properties: { after: "PT2M" } } });
      expect(calls[0]?.method).toBe("POST");
      expect(calls[0]?.url.pathname).toBe(RECONNECT_PATH);
      expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { after: "PT2M" } });
    });

    test("omits the body when no reconnect request is supplied", async () => {
      const { fetch, calls } = mockFetch(() => empty(202));
      const client = new OrchidClient({ fetch });
      await client.backendReconnect(BACKEND_PARAMS);
      expect(calls[0]?.body).toBeNull();
      expect(calls[0]?.headers.has("Content-Type")).toBe(false);
    });
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.backendGet(BACKEND_PARAMS);
    await client.backendGet(BACKEND_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
    expect(refreshes).toBe(2);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(BACKEND)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendGet(BACKEND_PARAMS)).resolves.toEqual(BACKEND);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backendGet(BACKEND_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(BACKEND_TEMPLATE, { ...BACKEND_PARAMS, backendId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(BACKEND_TEMPLATE, { ...BACKEND_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(BACKEND_TEMPLATE, { subscriptionId: BASE_PARAMS.subscriptionId })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(BACKENDS_TEMPLATE, BASE_PARAMS)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backendGet(BACKEND_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BACKEND_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("backend_create_or_update handler forwards the body and returns the contract", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_create_or_update", {
      ...BACKEND_PARAMS,
      body: BACKEND,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(BACKEND);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(BACKEND);
  });

  test("backend_reconnect handler posts the reconnect request", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_reconnect", {
      ...BACKEND_PARAMS,
      body: { properties: { after: "PT5M" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ reconnected: true }));
    expect(calls[0]?.url.pathname).toBe(RECONNECT_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { after: "PT5M" } });
  });

  test("backend_get_entity_tag handler returns the ETag state", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "CCCCCCC" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_get_entity_tag", BACKEND_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ etag: "CCCCCCC", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("backend_update and backend_delete handlers report success", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("backend_update", {
      ...BACKEND_PARAMS,
      ifMatch: "AAAAAAA",
      body: { properties: { title: "t" } },
    });
    expect(updated.content[0]?.text).toBe(JSON.stringify({ updated: true }));
    const deleted = await server.callTool("backend_delete", { ...BACKEND_PARAMS, ifMatch: "*" });
    expect(deleted.content[0]?.text).toBe(JSON.stringify({ deleted: true }));
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { ...BACKEND_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const failure = await server.callTool("backend_get", BACKEND_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-23"
    );
    expect(server.version).toBe("0.0.1");
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toContain("Backend_Reconnect");
    expect(BACKEND_ID).toBe("proxybackend");
  });
});
