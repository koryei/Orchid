import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type LoggerContract,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const LOGGERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const LOGGER_TEMPLATE = `${LOGGERS_TEMPLATE}/{loggerId}`;
const BASE = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const SCOPES = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LOGGERS_TEMPLATE}`,
      `HEAD ${LOGGER_TEMPLATE}`,
      `GET ${LOGGER_TEMPLATE}`,
      `PUT ${LOGGER_TEMPLATE}`,
      `PATCH ${LOGGER_TEMPLATE}`,
      `DELETE ${LOGGER_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLoggers hits the collection path with api-version and OData query", async () => {
    const payload = { value: [{ name: "logger-a" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...SCOPES });
    const result = await client.listLoggers({ $filter: "name eq 'logger-a'", $top: 10, $skip: 5 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/loggers`);
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'logger-a'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLoggerEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"etag-1\"" } }));
    const client = createClient({ fetch, ...SCOPES });
    const etag = await client.getLoggerEntityTag({ loggerId: "logger-a" });
    expect(etag).toBe("\"etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/loggers/logger-a`);
  });

  test("getLogger decodes the logger contract", async () => {
    const logger: LoggerContract = {
      name: "logger-a",
      properties: { loggerType: "azureEventHub", credentials: { name: "eh" } },
    };
    const { fetch } = mockFetch(() => json(logger));
    const client = new OrchidClient({ fetch, ...SCOPES, loggerId: "logger-a" });
    await expect(client.getLogger()).resolves.toEqual(logger);
  });

  test("createOrUpdateLogger sends the JSON body and optional If-Match header", async () => {
    const body = { properties: { loggerType: "azureEventHub" as const, credentials: { name: "eh" } } };
    const { fetch, calls } = mockFetch(() => json({ name: "logger-a" }, 201));
    const client = new OrchidClient({ fetch, ...SCOPES });
    const created = await client.createOrUpdateLogger({ loggerId: "logger-a", body, ifMatch: "\"etag-0\"" });
    expect(created).toEqual({ name: "logger-a" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-0\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateLogger requires If-Match and uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "logger-a" }));
    const client = new OrchidClient({ fetch, ...SCOPES });
    await client.updateLogger({ loggerId: "logger-a", body: { properties: { isBuffered: false } }, ifMatch: "\"etag-1\"" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
  });

  test("deleteLogger resolves on 204 and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...SCOPES });
    await expect(client.deleteLogger({ loggerId: "logger-a", ifMatch: "\"etag-1\"" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, ...SCOPES, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLoggers()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, ...SCOPES, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLoggers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, ...SCOPES, maxRetries: 3 });
    await expect(client.getLogger({ loggerId: "logger-a" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, ...SCOPES, maxRetries: 0 });
    await expect(client.listLoggers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, ...SCOPES, maxRetries: 0 });
    await expect(client.listLoggers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(LOGGERS_TEMPLATE, SCOPES)).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl(LOGGER_TEMPLATE, SCOPES)).toThrow("Missing required path parameter: loggerId");
    expect(() => safe.buildUrl(LOGGER_TEMPLATE, { ...SCOPES, loggerId: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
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

  test("logger_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "logger-a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...SCOPES }));
    const tool = tools.find((entry) => entry.name === "logger_list_by_service");
    if (!tool) {
      throw new Error("logger_list_by_service tool missing");
    }
    const result = await tool.handler({ $top: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"logger-a\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("logger_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPES }));
    const failure = await server.callTool("logger_get", { loggerId: "logger-a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("logger_update validates its input before calling the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "logger-a" }));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPES }));
    const invalid = await server.callTool("logger_update", { loggerId: "logger-a", body: {} });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("logger_delete handler executes and returns a confirmation", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPES }));
    const result = await server.callTool("logger_delete", { loggerId: "logger-a", ifMatch: "\"etag-1\"" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
