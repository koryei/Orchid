import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BACKEND,
  BACKEND_ID,
  BACKEND_PARAMS,
  BACKEND_PATH,
  BACKEND_TEMPLATE,
  BACKENDS,
  BACKENDS_PATH,
  BACKENDS_TEMPLATE,
  BACKEND_UPDATE_BODY,
  ETAG,
  RECONNECT_TEMPLATE,
  SERVICE_PARAMS,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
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
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("backendListByService sends OData query parameters and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKENDS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.backendListByService({
      ...SERVICE_PARAMS,
      filter: "name eq 'a'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(BACKENDS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(BACKENDS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits unset list query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKENDS));
    const client = new OrchidClient({ fetch });
    await client.backendListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$skip")).toBe(false);
  });

  test("backendGetEntityTag issues HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: ETAG } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.backendGetEntityTag(BACKEND_PARAMS);
    expect(result.etag).toBe(ETAG);
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(BACKEND_PATH);
  });

  test("backendGet returns the backend contract", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch });
    await expect(client.backendGet(BACKEND_PARAMS)).resolves.toEqual(BACKEND);
    expect(calls[0]?.url.pathname).toBe(BACKEND_PATH);
  });

  test("backendCreateOrUpdate sends the JSON body and optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 201));
    const client = new OrchidClient({ fetch });
    await client.backendCreateOrUpdate(
      { ...BACKEND_PARAMS, ifMatch: ETAG },
      { url: BACKEND.url, title: BACKEND.title }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ url: BACKEND.url, title: BACKEND.title });
  });

  test("backendCreateOrUpdate omits If-Match when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch });
    await client.backendCreateOrUpdate(BACKEND_PARAMS, { url: BACKEND.url });
    expect(calls[0]?.headers.has("If-Match")).toBe(false);
  });

  test("backendUpdate PATCHes with a mandatory If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...BACKEND, ...BACKEND_UPDATE_BODY }));
    const client = new OrchidClient({ fetch });
    const result = await client.backendUpdate({ ...BACKEND_PARAMS, ifMatch: ETAG }, BACKEND_UPDATE_BODY);
    expect(result.title).toBe(BACKEND_UPDATE_BODY.title);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ...BACKEND_UPDATE_BODY });
  });

  test("backendDelete resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.backendDelete({ ...BACKEND_PARAMS, ifMatch: ETAG })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
  });

  test("backendReconnect POSTs to the reconnect sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.backendReconnect(BACKEND_PARAMS, { after: "PT2M" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${BACKEND_PATH}/reconnect`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ after: "PT2M" });
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.backendGet({ ...BACKEND_PARAMS, resourceGroupName: "rg name" });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}/backends/${BACKEND_ID}`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(BACKENDS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backendListByService(SERVICE_PARAMS)).resolves.toEqual(BACKENDS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.backendGet(BACKEND_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection from configured headers", async () => {
    const { fetch } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "x-bad": "value\r\nInjected: 1" } });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF header injection from a bearer token", async () => {
    const { fetch } = mockFetch(() => json(BACKEND));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: "tok\r\nInjected: 1" });
    await expect(client.backendGet(BACKEND_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.backendGet(BACKEND_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("createClient mirrors the OrchidClient constructor", () => {
    expect(createClient({ baseUrl: "https://example.test" }).baseUrl).toBe("https://example.test");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${BACKENDS_TEMPLATE}`,
      `HEAD ${BACKEND_TEMPLATE}`,
      `GET ${BACKEND_TEMPLATE}`,
      `PUT ${BACKEND_TEMPLATE}`,
      `PATCH ${BACKEND_TEMPLATE}`,
      `DELETE ${BACKEND_TEMPLATE}`,
      `POST ${RECONNECT_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool has a unique name and a non-empty description", () => {
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  test("backend_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(BACKEND));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backend_get");
    if (!tool) {
      throw new Error("backend_get tool missing");
    }
    const result = await tool.handler(BACKEND_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BACKEND));
  });

  test("backend_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_create_or_update", {
      ...BACKEND_PARAMS,
      ifMatch: ETAG,
      body: BACKEND_UPDATE_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe(ETAG);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ ...BACKEND_UPDATE_BODY });
  });

  test("backend_delete handler reports deletion", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_delete", { ...BACKEND_PARAMS, ifMatch: ETAG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ deleted: true, backendId: BACKEND_ID }));
  });

  test("backend_reconnect handler posts to the reconnect route", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_reconnect", { ...BACKEND_PARAMS, body: { after: "PT1M" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${BACKEND_PATH}/reconnect`);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("backend_get", { ...BACKEND_PARAMS, backendId: "has space" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("backend_get", { ...BACKEND_PARAMS, backendId: "" });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("backend_get", BACKEND_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-21"
    );
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("head entity tag tool surfaces the ETag header", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: ETAG } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("backend_get_entity_tag", BACKEND_PARAMS);
    expect(result.content[0]?.text).toBe(JSON.stringify({ etag: ETAG }));
  });
});
