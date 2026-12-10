import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementDiagnosticsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  DiagnosticCreateOrUpdateInput,
  DiagnosticListByServiceInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const DIAGNOSTIC = {
  id: "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics/default",
  name: "default",
  type: "Microsoft.ApiManagement/service/diagnostics",
  properties: { enabled: true },
};

const LOGGER = {
  id: "/subscriptions/subid/resourcegroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics/default/loggers/applicationinsights",
  name: "applicationinsights",
  type: "Microsoft.ApiManagement/service/diagnostics/loggers",
  properties: {
    credentials: { instrumentationKey: "0000" },
    isBuffered: false,
    loggerType: "applicationInsights",
  },
};

const DIAGNOSTICS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_BASE = `${DIAGNOSTICS_BASE}/{diagnosticId}`;
const LOGGERS_BASE = `${DIAGNOSTIC_BASE}/loggers`;
const LOGGER_BASE = `${LOGGERS_BASE}/{loggerid}`;

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1" };
const DIAG_SCOPE = { ...SCOPE, diagnosticId: "default" };
const LOGGER_SCOPE = { ...DIAG_SCOPE, loggerid: "applicationinsights" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 diagnostic operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${DIAGNOSTICS_BASE}`)).toBe(true);
    expect(keys.has(`DELETE ${DIAGNOSTIC_BASE}`)).toBe(true);
    expect(keys.has(`GET ${DIAGNOSTIC_BASE}`)).toBe(true);
    expect(keys.has(`HEAD ${DIAGNOSTIC_BASE}`)).toBe(true);
    expect(keys.has(`PATCH ${DIAGNOSTIC_BASE}`)).toBe(true);
    expect(keys.has(`PUT ${DIAGNOSTIC_BASE}`)).toBe(true);
    expect(keys.has(`GET ${LOGGERS_BASE}`)).toBe(true);
    expect(keys.has(`DELETE ${LOGGER_BASE}`)).toBe(true);
    expect(keys.has(`HEAD ${LOGGER_BASE}`)).toBe(true);
    expect(keys.has(`PUT ${LOGGER_BASE}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("apim_diagnostics_get")?.path).toBe(DIAGNOSTIC_BASE);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath(LOGGER_BASE, LOGGER_SCOPE)).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics/default/loggers/applicationinsights"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApiManagementDiagnosticsClient", () => {
  test("listByService calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [DIAGNOSTIC], nextLink: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByService(SCOPE);

    expect(result?.value?.[0]?.name).toBe("default");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("listByService forwards $filter, $top and $skip", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listByService({ ...SCOPE, filter: "id eq 'default'", top: 10, skip: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("id eq 'default'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("get returns the diagnostic contract", async () => {
    const mock = makeFetch([jsonResponse(DIAGNOSTIC)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get(DIAG_SCOPE);

    expect(result?.properties?.enabled).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/diagnostics/default"
    );
  });

  test("head issues a HEAD request and returns the ETag", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"AAAAAAAACGA="' })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.head(DIAG_SCOPE);

    expect(result.etag).toBe('"AAAAAAAACGA="');
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdate PUTs the JSON body with the If-Match header", async () => {
    const mock = makeFetch([jsonResponse(DIAGNOSTIC, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { enabled: true } };
    const result = await client.createOrUpdate({ ...DIAG_SCOPE, body, ifMatch: "*" });

    expect(result?.name).toBe("default");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
  });

  test("createOrUpdate omits If-Match when it is not supplied", async () => {
    const mock = makeFetch([jsonResponse(DIAGNOSTIC)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdate({ ...DIAG_SCOPE, body: { properties: { enabled: false } } });

    expect(mock.calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("update PATCHes the body with If-Match", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { enabled: true } };
    await client.update({ ...DIAG_SCOPE, body, ifMatch: "*" });

    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(call?.headers.get("If-Match")).toBe("*");
  });

  test("delete sends If-Match and accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ ...DIAG_SCOPE, ifMatch: "*" });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.headers.get("If-Match")).toBe("*");
  });

  test("listLoggers calls the nested loggers endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [LOGGER], nextLink: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listLoggers({ ...DIAG_SCOPE, top: 3 });

    expect(result?.value?.[0]?.name).toBe("applicationinsights");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/diagnostics/default/loggers")).toBe(true);
    expect(url.searchParams.get("$top")).toBe("3");
  });

  test("detachLogger DELETEs the logger association", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.detachLogger(LOGGER_SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/loggers/applicationinsights")).toBe(true);
  });

  test("checkLoggerEntityExists returns true on a 204 HEAD response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const exists = await client.checkLoggerEntityExists(LOGGER_SCOPE);

    expect(exists).toBe(true);
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("attachLogger PUTs and returns the logger contract", async () => {
    const mock = makeFetch([jsonResponse(LOGGER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.attachLogger(LOGGER_SCOPE);

    expect(result?.properties?.loggerType).toBe("applicationInsights");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [DIAGNOSTIC] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByService(SCOPE);

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(DIAG_SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listByService(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a serviceName violating the OpenAPI pattern", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listByService({ ...SCOPE, serviceName: "-bad-name-" })).rejects.toThrow(
      "serviceName does not match the required pattern"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a diagnosticId violating the OpenAPI pattern", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get({ ...SCOPE, diagnosticId: "bad*id" })).rejects.toThrow(
      "diagnosticId does not match the required pattern"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a loggerid violating the OpenAPI pattern", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.detachLogger({ ...DIAG_SCOPE, loggerid: "bad#id" })).rejects.toThrow(
      "loggerid does not match the required pattern"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence in x-test header value");
  });

  test("rejects a CRLF If-Match header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.delete({ ...DIAG_SCOPE, ifMatch: "a\r\nb" })).rejects.toThrow(
      "Invalid CRLF sequence in If-Match header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listByService(SCOPE)).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new ApiManagementDiagnosticsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listByService(SCOPE);

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/subid/");
  });
});

describe("MCP tool handlers", () => {
  test("apim_diagnostics_list_by_service handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [DIAGNOSTIC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_diagnostics_list_by_service");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SCOPE, top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("apim_diagnostics_create_or_update handler sends the diagnostic body", async () => {
    const mock = makeFetch([jsonResponse(DIAGNOSTIC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_diagnostics_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...DIAG_SCOPE,
      body: { properties: { enabled: true } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("enabled");
  });

  test("apim_diagnostics_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_diagnostics_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...DIAG_SCOPE, ifMatch: "*" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("apim_diagnostics_get handler returns the diagnostic contract", async () => {
    const mock = makeFetch([jsonResponse(DIAGNOSTIC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_diagnostics_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(DIAG_SCOPE);
    expect(result).toEqual(DIAGNOSTIC);
  });

  test("apim_diagnostics_head handler returns the ETag", async () => {
    const mock = makeFetch([emptyResponse(200, { ETag: '"etag-1"' })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_diagnostics_head");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(DIAG_SCOPE);
    expect(result).toEqual({ etag: '"etag-1"' });
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("apim_diagnostic_loggers_check_entity_exists handler reports existence", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "apim_diagnostic_loggers_check_entity_exists");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(LOGGER_SCOPE);
    expect(result).toEqual({ exists: true });
    expect(mock.calls[0]?.method).toBe("HEAD");
  });
});

describe("Zod schemas", () => {
  test("DiagnosticListByServiceInput rejects unknown properties", () => {
    expect(DiagnosticListByServiceInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("DiagnosticListByServiceInput rejects an empty subscription id", () => {
    expect(DiagnosticListByServiceInput.safeParse({ ...SCOPE, subscriptionId: "" }).success).toBe(false);
  });

  test("DiagnosticListByServiceInput rejects a negative skip", () => {
    expect(DiagnosticListByServiceInput.safeParse({ ...SCOPE, skip: -1 }).success).toBe(false);
  });

  test("DiagnosticCreateOrUpdateInput requires the body", () => {
    expect(DiagnosticCreateOrUpdateInput.safeParse(DIAG_SCOPE).success).toBe(false);
    expect(
      DiagnosticCreateOrUpdateInput.safeParse({ ...DIAG_SCOPE, body: { properties: { enabled: true } } }).success
    ).toBe(true);
  });

  test("DiagnosticCreateOrUpdateInput rejects a body missing required properties", () => {
    expect(
      DiagnosticCreateOrUpdateInput.safeParse({ ...DIAG_SCOPE, body: { properties: {} } }).success
    ).toBe(false);
  });
});
