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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const LOGGER_ID = "logger-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers/{loggerId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLoggers builds the scoped URL with filters and api-version", async () => {
    const payload = { value: [{ id: "logger-1", name: "logger-1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.listLoggers({ ...SCOPE, filter: "name eq 'logger-1'", top: 5, skip: 0 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/loggers"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'logger-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLoggerEntityTag issues HEAD and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getLoggerEntityTag({ ...SCOPE, loggerId: LOGGER_ID });
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
    expect(result.etag).toBe("W/\"etag-1\"");
  });

  test("getLogger decodes a logger entity", async () => {
    const logger = { id: "logger-1", properties: { loggerType: "azureEventHub" } };
    const { fetch, calls } = mockFetch(() => json(logger));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.getLogger({
      subscriptionId: "",
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      loggerId: LOGGER_ID,
    });
    expect(result).toEqual(logger);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/loggers/logger-1")).toBe(true);
  });

  test("createOrUpdateLogger sends a JSON body with If-Match", async () => {
    const created = { id: "logger-1", properties: { loggerType: "azureEventHub" } };
    const { fetch, calls } = mockFetch(() => json(created, 201, { ETag: "etag-2" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateLogger(
      { ...SCOPE, loggerId: LOGGER_ID },
      { properties: { loggerType: "azureEventHub" } },
      { ifMatch: "*" }
    );
    expect(result.status).toBe(201);
    expect(result.etag).toBe("etag-2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { loggerType: "azureEventHub" } });
  });

  test("updateLogger issues PATCH and deleteLogger returns the status code", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) =>
      call === 1 ? json({ id: "logger-1" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateLogger(
      { ...SCOPE, loggerId: LOGGER_ID },
      { properties: { description: "updated" } },
      { ifMatch: "etag-2" }
    );
    expect(updated.data).toEqual({ id: "logger-1" });
    const status = await client.deleteLogger({ ...SCOPE, loggerId: LOGGER_ID }, { ifMatch: "etag-2" });
    expect(status).toBe(204);
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLoggers(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLogger({ ...SCOPE, loggerId: LOGGER_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLogger({ ...SCOPE, loggerId: LOGGER_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLoggers(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLoggers(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF and path traversal inputs", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/loggers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.resolvePath("/loggers/{loggerId}", { loggerId: "../../etc" })).toThrow(
      "Invalid path traversal sequence"
    );
    expect(() => client.resolvePath("/loggers/{loggerId}", { loggerId: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence"
    );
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
  });

  test("logger_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: "logger-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "logger_get");
    if (!tool) {
      throw new Error("logger_get tool missing");
    }
    const result = await tool.handler({ ...SCOPE, loggerId: LOGGER_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"logger-1\"}");
  });

  test("logger_list_by_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("logger_list_by_service", { resourceGroupName: "", serviceName: "apim" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("logger_list_by_service", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("logger_create_or_update forwards the body and returns status", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "logger-1" }, 200, { ETag: "etag-3" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("logger_create_or_update", {
      ...SCOPE,
      loggerId: LOGGER_ID,
      body: { properties: { loggerType: "applicationInsights" } },
      ifMatch: "etag-2",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      etag: "etag-3",
      data: { id: "logger-1" },
    });
    expect(calls[0]?.method).toBe("PUT");
  });

  test("logger_delete and logger_get_entity_tag handlers run end to end", async () => {
    const { fetch } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? new Response(null, { status: 200, headers: { ETag: "etag-4" } }) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tag = await server.callTool("logger_get_entity_tag", { ...SCOPE, loggerId: LOGGER_ID });
    expect(tag.isError).toBeUndefined();
    expect(JSON.parse(tag.content[0]?.text ?? "{}")).toEqual({ status: 200, etag: "etag-4" });
    const deleted = await server.callTool("logger_delete", { ...SCOPE, loggerId: LOGGER_ID });
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ status: 200 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
