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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const LOGGER_ID = "loggerId";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/loggers";
const ENTITY_PATH = `${COLLECTION_PATH}/{loggerId}`;
const SERVICE_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

const LOGGER: LoggerContract = {
  id: `${SERVICE_ROOT}/loggers/${LOGGER_ID}`,
  name: LOGGER_ID,
  type: "Microsoft.ApiManagement/service/loggers",
  properties: {
    credentials: {
      connectionString: "Endpoint=sb://apim.servicebus.windows.net/;SharedAccessKeyName=Send",
      name: "apim",
    },
    description: "Sample description",
    isBuffered: true,
    loggerType: "azureEventHub",
    resourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.EventHub/namespaces/apim",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_PATH}`,
      `DELETE ${ENTITY_PATH}`,
      `GET ${ENTITY_PATH}`,
      `HEAD ${ENTITY_PATH}`,
      `PATCH ${ENTITY_PATH}`,
      `PUT ${ENTITY_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Logger_ListByService",
      "Logger_Delete",
      "Logger_Get",
      "Logger_GetEntityTag",
      "Logger_Update",
      "Logger_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listLoggers hits the loggers collection with api-version, filter and paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 2, value: [LOGGER], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listLoggers({ ...PARAMS, filter: "name eq 'loggerId'", top: 10, skip: 5 });
    expect(result.value?.[0]?.name).toBe(LOGGER_ID);
    expect(result.count).toBe(2);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/loggers`);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'loggerId'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLogger returns the entity and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER, 200, { ETag: "AAAA" }));
    const client = createClient({ fetch });
    const result = await client.getLogger({ ...PARAMS, loggerId: LOGGER_ID }, { apiVersion: "2020-01-01" });
    expect(result.properties?.loggerType).toBe("azureEventHub");
    expect(result.properties?.credentials.name).toBe("apim");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_ROOT}/loggers/${LOGGER_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getLoggerEntityTag issues a HEAD request and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: 'W/"etag-1"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.getLoggerEntityTag({ ...PARAMS, loggerId: LOGGER_ID });
    expect(result.etag).toBe('W/"etag-1"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_ROOT}/loggers/${LOGGER_ID}`);
  });

  test("deleteLogger sends If-Match and the force query flag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteLogger({ ...PARAMS, loggerId: LOGGER_ID, ifMatch: "*", force: true });
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("updateLogger PATCHes the JSON body with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.updateLogger({
      ...PARAMS,
      loggerId: LOGGER_ID,
      ifMatch: "*",
      body: { properties: { description: "updated", isBuffered: false } },
    });
    expect(result.status).toBe(204);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { description: "updated", isBuffered: false },
    });
  });

  test("createOrUpdateLogger PUTs the body and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateLogger({ ...PARAMS, loggerId: LOGGER_ID, body: LOGGER });
    expect(result.id).toBe(LOGGER.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(LOGGER);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listLoggers(PARAMS);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLoggers(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listLoggers(PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLoggers(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and invalid logger identifiers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getLogger({ ...PARAMS, resourceGroupName: "../other", loggerId: LOGGER_ID })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(client.getLogger({ ...PARAMS, loggerId: "bad#id" })).rejects.toThrow("Invalid loggerId");
    await expect(client.getLogger({ ...PARAMS, serviceName: "-bad-", loggerId: LOGGER_ID })).rejects.toThrow(
      "Invalid serviceName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listLoggers(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLoggers(PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(6);
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/loggers") ? json({ value: [LOGGER] }) : json(LOGGER)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, loggerId: LOGGER_ID };
    const inputs: Record<string, unknown> = {
      api_management_list_loggers: { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      api_management_get_logger: base,
      api_management_get_logger_entity_tag: base,
      api_management_delete_logger: { ...base, ifMatch: "*" },
      api_management_update_logger: { ...base, ifMatch: "*", body: { properties: { description: "d" } } },
      api_management_create_or_update_logger: { ...base, body: LOGGER },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls.map((call) => call.method).sort()).toEqual(["DELETE", "GET", "GET", "HEAD", "PATCH", "PUT"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LOGGER)).fetch }));
    const invalid = await server.callTool("api_management_get_logger", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_get_logger", { ...PARAMS, loggerId: LOGGER_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-10"
    );
  });
});
