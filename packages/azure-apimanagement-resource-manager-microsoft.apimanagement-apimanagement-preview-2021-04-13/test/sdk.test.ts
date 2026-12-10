import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LOGGERS_PATH,
  LOGGER_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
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

const base = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const withLogger = { ...base, loggerId: "logger-1" };

const loggerContract = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/loggers/logger-1",
  type: "Microsoft.ApiManagement/service/loggers",
  name: "logger-1",
  properties: { loggerType: "azureEventHub", description: "event hub logger", isBuffered: true },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LOGGERS_PATH}`,
      `HEAD ${LOGGER_PATH}`,
      `GET ${LOGGER_PATH}`,
      `PUT ${LOGGER_PATH}`,
      `PATCH ${LOGGER_PATH}`,
      `DELETE ${LOGGER_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Logger_ListByService",
      "Logger_GetEntityTag",
      "Logger_Get",
      "Logger_CreateOrUpdate",
      "Logger_Update",
      "Logger_Delete",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listLoggersByService expands path params and forwards OData query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [loggerContract], count: 1 }));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.listLoggersByService({ ...base, filter: "name eq 'logger-1'", top: 5, skip: 2 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/loggers"
    );
    expect(url.searchParams.get("$filter")).toBe("name eq 'logger-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getLogger returns the entity and getLoggerEntityTag reads the ETag header", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD"
        ? new Response(null, { status: 200, headers: { ETag: "W/\"etag-1\"" } })
        : json(loggerContract, 200, { ETag: "W/\"etag-1\"" })
    );
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const entity = await client.getLogger(withLogger);
    expect(entity.name).toBe("logger-1");
    const etag = await client.getLoggerEntityTag(withLogger);
    expect(etag).toBe("W/\"etag-1\"");
    expect(calls.map((call) => call.method)).toEqual(["GET", "HEAD"]);
    expect(calls[0]?.url).toContain("/loggers/logger-1?api-version=2021-04-01-preview");
  });

  test("createOrUpdateLogger sends JSON body and If-Match precondition", async () => {
    const { fetch, calls } = mockFetch(() => json(loggerContract, 201, { ETag: "etag-2" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateLogger(
      withLogger,
      { properties: { loggerType: "azureEventHub", description: "event hub logger" } },
      { ifMatch: "*" }
    );
    expect(created.properties?.loggerType).toBe("azureEventHub");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { loggerType: "azureEventHub", description: "event hub logger" },
    });
  });

  test("updateLogger requires If-Match and sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(loggerContract));
    const client = new OrchidClient({ fetch });
    await client.updateLogger(withLogger, { properties: { description: "updated" } }, { ifMatch: "etag-1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
    await expect(client.updateLogger(withLogger, {})).rejects.toThrow("Missing If-Match header");
    expect(calls).toHaveLength(1);
  });

  test("deleteLogger resolves on 204 and surfaces ApiError on failure", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json({ error: { message: "precondition" } }, 412)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteLogger(withLogger, { ifMatch: "etag-1" })).resolves.toBeUndefined();
    const error = await client.deleteLogger(withLogger, { ifMatch: "etag-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(412);
      expect(error.body).toEqual({ error: { message: "precondition" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("retries 429 honouring Retry-After, then 503 exhaustion", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return json({ message: "slow down" }, 429, { "Retry-After": "0" });
      }
      if (attempt === 2) {
        return json(loggerContract);
      }
      return json({ message: "down" }, 503);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.getLogger(withLogger)).resolves.toEqual(loggerContract);
    expect(calls).toHaveLength(2);
    await expect(client.getLogger(withLogger)).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(4);
  });

  test("does not retry 401 and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "unauthorized" }, 401) : new Response("{not-json", { status: 200 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLogger(withLogger)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
    await expect(client.getLogger(withLogger)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal, CRLF injection and unsupported protocols", async () => {
    const invalidProtocol = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => invalidProtocol.buildUrl("/loggers")).toThrow("Unsupported protocol");
    const traversal = new OrchidClient();
    await expect(traversal.getLogger({ ...withLogger, loggerId: "../../secret" })).rejects.toThrow(
      "Invalid path parameter loggerId"
    );
    await expect(
      traversal.getLogger({ ...withLogger, resourceGroupName: "rg\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid path parameter resourceGroupName");
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.getLogger(withLogger)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("requires a subscription id and aborts via caller signal", async () => {
    const noSubscription = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(noSubscription.getLogger({ resourceGroupName: "rg", serviceName: "svc", loggerId: "l" })).rejects.toThrow(
      "Missing subscriptionId"
    );
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLogger(withLogger, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${LOGGERS_PATH}`,
      `HEAD ${LOGGER_PATH}`,
      `GET ${LOGGER_PATH}`,
      `PUT ${LOGGER_PATH}`,
      `PATCH ${LOGGER_PATH}`,
      `DELETE ${LOGGER_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("logger_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(loggerContract));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "logger_get");
    if (!tool) {
      throw new Error("logger_get tool missing");
    }
    const result = await tool.handler(withLogger);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(loggerContract);
  });

  test("logger_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "precondition" }, 412));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("logger_update", withLogger);
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("logger_update", { ...withLogger, ifMatch: "etag-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("412:")).toBe(true);
  });

  test("logger_delete and logger_list_by_service handlers run against the mock transport", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ value: [], count: 0 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("logger_delete", { ...withLogger, ifMatch: "etag-1" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const listed = await server.callTool("logger_list_by_service", base);
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({ value: [], count: 0 });
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
