import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { BACKEND, BACKEND_COLLECTION, BACKEND_PATH, SERVICE, SUB_ID, TEMPLATES } from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const SERVICE_PARAMS = SERVICE;
const BACKEND_PARAMS = { ...SERVICE_PARAMS, backendId: "backend-1" } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.backends}`,
      `HEAD ${TEMPLATES.backend}`,
      `GET ${TEMPLATES.backend}`,
      `PUT ${TEMPLATES.backend}`,
      `PATCH ${TEMPLATES.backend}`,
      `DELETE ${TEMPLATES.backend}`,
      `POST ${TEMPLATES.reconnect}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("backendListByService hits the backends path with api-version and OData paging", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.backendListByService({ ...SERVICE_PARAMS, filter: "name eq 'b'", top: 10, skip: 0 });
    expect(result).toEqual(BACKEND_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/backends`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'b'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("0");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("backendGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.backendGet({ ...BACKEND_PARAMS, backendId: "backend 1" });
    expect(result).toEqual(BACKEND);
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_BASE_BACKENDS}/backend%201`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("backendGetEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"v2"' } }));
    const client = new OrchidClient({ fetch });
    const result = await client.backendGetEntityTag(BACKEND_PARAMS);
    expect(result).toEqual({ etag: '"v2"' });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(BACKEND_PATH);
  });

  test("backendCreateOrUpdate sends a JSON PUT body, If-Match and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 201));
    const client = new OrchidClient({ fetch });
    const payload = { properties: { url: "https://orders.example.test" } };
    const result = await client.backendCreateOrUpdate({ ...BACKEND_PARAMS, body: payload }, { ifMatch: '"etag-1"' });
    expect(result.id).toBe(BACKEND.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("backendUpdate sends a PATCH body and backendDelete returns void for 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(BACKEND)
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.backendUpdate({ ...BACKEND_PARAMS, body: { properties: { title: "t" } } });
    expect(updated).toEqual(BACKEND);
    expect(calls[0]?.method).toBe("PATCH");
    await expect(client.backendDelete(BACKEND_PARAMS)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.url.pathname).toBe(BACKEND_PATH);
  });

  test("backendReconnect posts to the reconnect route with an optional body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await expect(client.backendReconnect({ ...BACKEND_PARAMS })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${BACKEND_PATH}/reconnect`);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_COLLECTION));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.backendListByService(SERVICE_PARAMS);
    await client.backendListByService(SERVICE_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(BACKEND)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendGet(BACKEND_PARAMS)).resolves.toEqual(BACKEND);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backendListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.backend, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.backend, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.backends)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(BACKEND_COLLECTION));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.backendListByService(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backendListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

const SERVICE_BASE_BACKENDS = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/backends`;

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.backends}`,
      `HEAD ${TEMPLATES.backend}`,
      `GET ${TEMPLATES.backend}`,
      `PUT ${TEMPLATES.backend}`,
      `PATCH ${TEMPLATES.backend}`,
      `DELETE ${TEMPLATES.backend}`,
      `POST ${TEMPLATES.reconnect}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("backend_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(BACKEND_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_list_by_service");
    if (!tool) {
      throw new Error("backend_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BACKEND_COLLECTION));
  });

  test("backend_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { ...BACKEND_PARAMS, backendId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("backend_get", BACKEND_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("backend_create_or_update, backend_update, backend_get_entity_tag and backend_delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
      }
      return json(BACKEND);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const upserted = await server.callTool("backend_create_or_update", {
      ...BACKEND_PARAMS,
      body: { properties: { url: "https://orders.example.test" } },
    });
    expect(upserted.isError).toBeUndefined();
    expect(JSON.parse(upserted.content[0]?.text ?? "{}").name).toBe("backend-1");
    const patched = await server.callTool("backend_update", {
      ...BACKEND_PARAMS,
      body: { properties: { title: "renamed" } },
      ifMatch: '"etag-1"',
    });
    expect(patched.isError).toBeUndefined();
    const entityTag = await server.callTool("backend_get_entity_tag", BACKEND_PARAMS);
    expect(entityTag.isError).toBeUndefined();
    expect(JSON.parse(entityTag.content[0]?.text ?? "{}").etag).toBe('"etag-1"');
    const deleted = await server.callTool("backend_delete", BACKEND_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "HEAD", "DELETE"]);
  });

  test("backend_reconnect tool hits the reconnect route", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_reconnect", {
      ...BACKEND_PARAMS,
      body: { properties: { after: "PT2M" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_BASE_BACKENDS}/backend-1/reconnect`);
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
