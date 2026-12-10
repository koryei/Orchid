import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "sub-1";
const RG = "rg-1";
const SERVICE = "apim-1";
const LOGGER = "logger-1";
const SCOPE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/loggers`;

describe("ApiManagementClient", () => {
  test("listLoggers issues a bearer-authenticated GET with api-version and paging", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ id: LOGGER, name: "logger-1" }], count: 1 })
    );
    const client = makeClient(fetch);
    const page = await client.listLoggers(SUB, RG, SERVICE, { filter: "name eq 'logger-1'", top: 5, skip: 2 });
    expect(page.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(String(calls[0]?.url));
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SCOPE);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'logger-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getLoggerEntityTag returns the ETag header from a HEAD request", async () => {
    const { fetch, calls } = mockTransport(
      () => new Response(null, { status: 200, headers: { ETag: '"abc123"' } })
    );
    const client = makeClient(fetch);
    const etag = await client.getLoggerEntityTag(SUB, RG, SERVICE, LOGGER);
    expect(etag).toBe('"abc123"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(String(calls[0]?.url)).pathname).toBe(`${SCOPE}/${LOGGER}`);
  });

  test("getLogger returns the logger contract", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { id: LOGGER, properties: { loggerType: "azureEventHub" } })
    );
    const client = makeClient(fetch);
    const logger = await client.getLogger(SUB, RG, SERVICE, LOGGER);
    expect(logger.id).toBe(LOGGER);
    expect(logger.properties?.loggerType).toBe("azureEventHub");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateLogger sends a JSON body with If-Match", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: LOGGER, name: "logger-1" }));
    const client = makeClient(fetch);
    const body = { properties: { loggerType: "azureEventHub" as const, credentials: { name: "hub" } } };
    const created = await client.createOrUpdateLogger(SUB, RG, SERVICE, LOGGER, body, { ifMatch: "*" });
    expect(created.id).toBe(LOGGER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateLogger defaults If-Match to * and patches the resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: LOGGER }));
    const client = makeClient(fetch);
    await client.updateLogger(SUB, RG, SERVICE, LOGGER, { properties: { isBuffered: false } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { isBuffered: false } });
  });

  test("deleteLogger accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteLogger(SUB, RG, SERVICE, LOGGER, { ifMatch: '"abc"' })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe('"abc"');
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { error: { message: "unavailable" } })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const page = await client.listLoggers(SUB, RG, SERVICE);
    expect(page.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { id: LOGGER })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const logger = await client.getLogger(SUB, RG, SERVICE, LOGGER);
    expect(logger.id).toBe(LOGGER);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Logger not found" } })
    );
    const client = makeClient(fetch);
    const caught = await client.getLogger(SUB, RG, SERVICE, LOGGER).catch((err: unknown) => err);
    expect(caught instanceof ApiManagementError).toBe(true);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Logger not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: LOGGER }));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getLogger(SUB, RG, SERVICE, LOGGER);
    await client.getLogger(SUB, RG, SERVICE, LOGGER);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub 1", resourceGroupName: "rg-1" },
      { "api-version": "2022-04-01-preview", top: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/resourceGroups/rg-1?api-version=2022-04-01-preview"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/loggers")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/loggers", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("logger_list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ id: LOGGER }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "logger_list_by_service",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, top: 10 },
      client
    );
    expect(result).toEqual({ value: [{ id: LOGGER }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(SCOPE);
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("logger_create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: LOGGER }));
    const client = makeClient(fetch);
    const body = { properties: { loggerType: "applicationInsights", credentials: { instrumentationKey: "k" } } };
    const result = await callMcpTool(
      "logger_create_or_update",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, loggerId: LOGGER, body },
      client
    );
    expect(result).toEqual({ id: LOGGER });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("logger_update handler forwards the patch", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: LOGGER }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "logger_update",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        loggerId: LOGGER,
        body: { properties: { description: "updated" } },
      },
      client
    );
    expect(result).toEqual({ id: LOGGER });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { description: "updated" } });
  });

  test("logger_delete handler resolves for an empty 200 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(
      callMcpTool(
        "logger_delete",
        { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, loggerId: LOGGER },
        client
      )
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(String(calls[0]?.url)).pathname).toBe(`${SCOPE}/${LOGGER}`);
  });

  test("logger_get handler interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: LOGGER }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "logger_get",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, loggerId: LOGGER },
      client
    );
    expect(result).toEqual({ id: LOGGER });
    expect(new URL(String(calls[0]?.url)).pathname).toBe(`${SCOPE}/${LOGGER}`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("logger_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        loggerId: LOGGER,
        extra: true,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SERVICE,
        loggerId: LOGGER,
      }).success
    ).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "HEAD", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-18",
          "test"
        )
      )
    ).toBe(true);
  });
});
