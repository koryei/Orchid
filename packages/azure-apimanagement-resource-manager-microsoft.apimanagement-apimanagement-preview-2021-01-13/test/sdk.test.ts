import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  LOGGER,
  LOGGER_COLLECTION,
  LOGGER_ID,
  LOGGER_PATH,
  LOGGER_TEMPLATE,
  LOGGERS_PATH,
  LOGGERS_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SUB_ID,
} from "./fixtures";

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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

const LOGGER_PARAMS = { ...SERVICE_PARAMS, loggerId: LOGGER_ID } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${LOGGERS_TEMPLATE}`,
      `HEAD ${LOGGER_TEMPLATE}`,
      `GET ${LOGGER_TEMPLATE}`,
      `PUT ${LOGGER_TEMPLATE}`,
      `PATCH ${LOGGER_TEMPLATE}`,
      `DELETE ${LOGGER_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("loggerListByService forwards OData paging and authorization", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER_COLLECTION));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.loggerListByService({ ...SERVICE_PARAMS, filter: "name eq 'x'", top: 10, skip: 5 });
    expect(result).toEqual(LOGGER_COLLECTION);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(LOGGERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits unset OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER_COLLECTION));
    await new OrchidClient({ fetch }).loggerListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$skip")).toBe(false);
  });

  test("loggerGetEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const etag = await new OrchidClient({ fetch }).loggerGetEntityTag(LOGGER_PARAMS);
    expect(etag).toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(LOGGER_PATH);
  });

  test("loggerGet returns the logger entity", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER));
    const logger = await new OrchidClient({ fetch }).loggerGet(LOGGER_PARAMS);
    expect(logger).toEqual(LOGGER);
    expect(calls[0]?.url.pathname).toBe(LOGGER_PATH);
  });

  test("loggerCreateOrUpdate sends a JSON body and conditional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER, 201));
    const client = createClient({ fetch });
    const created = await client.loggerCreateOrUpdate({ ...LOGGER_PARAMS, body: LOGGER, ifMatch: '"etag"' });
    expect(created).toEqual(LOGGER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOGGER);
  });

  test("loggerUpdate requires If-Match and patches the logger", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER));
    const updated = await new OrchidClient({ fetch }).loggerUpdate({
      ...LOGGER_PARAMS,
      ifMatch: '"etag"',
      body: { properties: { description: "updated" } },
    });
    expect(updated).toEqual(LOGGER);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
  });

  test("loggerDelete resolves the status for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const response = await new OrchidClient({ fetch }).loggerDelete({ ...LOGGER_PARAMS, ifMatch: '"etag"' });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER));
    await new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" }).loggerGet({
      ...LOGGER_PARAMS,
      loggerId: "logger id",
    });
    expect(calls[0]?.url.pathname).toBe(`${LOGGERS_PATH}/logger%20id`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(LOGGER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.loggerGet(LOGGER_PARAMS)).resolves.toEqual(LOGGER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.loggerGet(LOGGER_PARAMS).catch((err: unknown) => err);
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
    await expect(client.loggerGet(LOGGER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch, maxRetries: 0 }).loggerGet(LOGGER_PARAMS)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(LOGGER_TEMPLATE, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(LOGGER_TEMPLATE)).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(LOGGER));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.loggerGet(LOGGER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.loggerGet(LOGGER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${LOGGERS_TEMPLATE}`,
      `HEAD ${LOGGER_TEMPLATE}`,
      `GET ${LOGGER_TEMPLATE}`,
      `PUT ${LOGGER_TEMPLATE}`,
      `PATCH ${LOGGER_TEMPLATE}`,
      `DELETE ${LOGGER_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logger_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LOGGER));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((entry) => entry.name === "logger_get");
    if (!tool) {
      throw new Error("logger_get tool missing");
    }
    const result = await tool.handler(LOGGER_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOGGER));
  });

  test("logger_list_by_service handler returns the paged collection", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER_COLLECTION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("logger_list_by_service", { ...SERVICE_PARAMS, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOGGER_COLLECTION));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("logger_update", { ...LOGGER_PARAMS, body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("logger_get", LOGGER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("logger_delete handler reports the response status", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((entry) => entry.name === "logger_delete");
    if (!tool) {
      throw new Error("logger_delete tool missing");
    }
    const result = await tool.handler({ ...LOGGER_PARAMS, ifMatch: '"etag"' });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ status: 200 }));
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
