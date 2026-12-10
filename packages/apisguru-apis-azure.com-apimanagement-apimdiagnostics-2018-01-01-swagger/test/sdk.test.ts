import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DiagnosticCollection,
  type FetchLike,
  type LoggerCollection,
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

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const DIAG = "applicationinsights";
const LOGGER = "applicationinsights";
const TEMPLATE_SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TEMPLATE_COLLECTION = `${TEMPLATE_SERVICE}/diagnostics`;
const TEMPLATE_ENTITY = `${TEMPLATE_COLLECTION}/{diagnosticId}`;
const TEMPLATE_LOGGERS = `${TEMPLATE_ENTITY}/loggers`;
const TEMPLATE_LOGGER = `${TEMPLATE_LOGGERS}/{loggerid}`;
const SERVICE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const COLLECTION_PATH = `${SERVICE_PATH}/diagnostics`;
const ENTITY_PATH = `${COLLECTION_PATH}/${DIAG}`;
const LOGGERS_PATH = `${ENTITY_PATH}/loggers`;
const LOGGER_PATH = `${LOGGERS_PATH}/${LOGGER}`;

const PAGE: DiagnosticCollection = {
  value: [
    {
      id: ENTITY_PATH,
      name: "default",
      type: "Microsoft.ApiManagement/service/diagnostics",
      properties: { enabled: false },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const ENTITY = {
  id: ENTITY_PATH,
  name: "default",
  properties: { enabled: true },
  type: "Microsoft.ApiManagement/service/diagnostics",
};

const LOGGER_PAGE: LoggerCollection = {
  count: 1,
  nextLink: "",
  value: [
    {
      id: LOGGER_PATH,
      name: LOGGER,
      properties: {
        credentials: { instrumentationKey: "key" },
        isBuffered: false,
        loggerType: "applicationInsights",
      },
      type: "Microsoft.ApiManagement/service/diagnostics/loggers",
    },
  ],
};

const LOGGER_ENTITY = {
  id: LOGGER_PATH,
  name: LOGGER,
  properties: {
    credentials: { instrumentationKey: "key" },
    isBuffered: false,
    loggerType: "applicationInsights",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_COLLECTION}`,
      `DELETE ${TEMPLATE_ENTITY}`,
      `GET ${TEMPLATE_ENTITY}`,
      `HEAD ${TEMPLATE_ENTITY}`,
      `PATCH ${TEMPLATE_ENTITY}`,
      `PUT ${TEMPLATE_ENTITY}`,
      `GET ${TEMPLATE_LOGGERS}`,
      `DELETE ${TEMPLATE_LOGGER}`,
      `HEAD ${TEMPLATE_LOGGER}`,
      `PUT ${TEMPLATE_LOGGER}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listByService hits the diagnostics collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value?.[0]?.properties?.enabled).toBe(false);
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      filter: "id eq 'default'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("id eq 'default'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get fetches a single diagnostic by id", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTITY));
    const client = new OrchidClient({ fetch });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
    });
    expect(result.properties?.enabled).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ENTITY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getEntityTag returns the ETag header of a HEAD response", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } })
    );
    const client = new OrchidClient({ fetch });
    const tag = await client.getEntityTag({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
    });
    expect(tag.etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.body).toBeNull();
  });

  test("createOrUpdate sends the body and optional If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTITY));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        diagnosticId: DIAG,
        etag: "*",
      },
      { properties: { enabled: true } }
    );
    expect(result.name).toBe("default");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.enabled).toBe(true);
  });

  test("update sends PATCH with If-Match and no response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.update(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        diagnosticId: DIAG,
        etag: "*",
      },
      { properties: { enabled: false } }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("delete sends DELETE with If-Match and rejects a missing ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.delete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
      etag: "*",
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    await expect(
      client.delete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        diagnosticId: DIAG,
      })
    ).rejects.toThrow("ETag is required");
  });

  test("listLoggers returns the paged logger collection", async () => {
    const { fetch, calls } = mockFetch(() => json(LOGGER_PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.listLoggers({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
      top: 5,
    });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.properties?.loggerType).toBe("applicationInsights");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LOGGERS_PATH);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("deleteLogger and createOrUpdateLogger hit the logger path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(LOGGER_ENTITY, 201)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
      loggerid: LOGGER,
    };
    await client.deleteLogger(params);
    const attached = await client.createOrUpdateLogger(params);
    expect(attached.name).toBe(LOGGER);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(LOGGER_PATH);
  });

  test("checkLoggerEntityExists performs a HEAD request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkLoggerEntityExists({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
      loggerid: LOGGER,
    });
    expect(result.etag).toBeNull();
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(LOGGER_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result).toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
      .catch((err: unknown) => err);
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
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({
        subscriptionId: SUB,
        resourceGroupName: "../other",
        serviceName: SERVICE,
      })
    ).rejects.toThrow("Invalid resourceGroupName");
  });

  test("rejects service names and identifiers violating the OpenAPI patterns", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
    await expect(
      client.get({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        diagnosticId: "bad#id",
      })
    ).rejects.toThrow("Invalid diagnosticId");
    await expect(
      client.deleteLogger({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        diagnosticId: DIAG,
        loggerid: "-bad-",
      })
    ).rejects.toThrow("Invalid loggerid");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      client.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByService(
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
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
  });

  test("list tool executes the SDK call through the handler", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_management_diagnostic_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      top: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("create-or-update tool passes the body and etag through", async () => {
    const { fetch, calls } = mockFetch(() => json(ENTITY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_management_diagnostic_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
      ifMatch: "*",
      body: { properties: { enabled: true } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("default");
  });

  test("logger tools execute against the logger endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(LOGGER_PAGE) : json(LOGGER_ENTITY, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("api_management_diagnostic_logger_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
    });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").count).toBe(1);
    const attached = await server.callTool("api_management_diagnostic_logger_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
      loggerid: LOGGER,
    });
    expect(attached.isError).toBeUndefined();
    expect(JSON.parse(attached.content[0]?.text ?? "{}").name).toBe(LOGGER);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(LOGGER_PATH);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(PAGE)).fetch }));
    const invalid = await server.callTool("api_management_diagnostic_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_diagnostic_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      diagnosticId: DIAG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
