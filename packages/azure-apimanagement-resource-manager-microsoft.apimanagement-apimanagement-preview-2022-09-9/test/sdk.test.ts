import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CREATE_BODY,
  DIAGNOSTIC,
  DIAGNOSTIC_ID,
  DIAGNOSTIC_PAGE,
  DIAGNOSTIC_PATH,
  DIAGNOSTICS_PATH,
  NEXT_PAGE,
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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;
const DIAGNOSTIC_PARAMS = { ...SCOPE, diagnosticId: DIAGNOSTIC_ID } as const;

const DIAGNOSTICS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_TEMPLATE = `${DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;

const ALL_ENDPOINTS = [
  `GET ${DIAGNOSTICS_TEMPLATE}`,
  `DELETE ${DIAGNOSTIC_TEMPLATE}`,
  `GET ${DIAGNOSTIC_TEMPLATE}`,
  `HEAD ${DIAGNOSTIC_TEMPLATE}`,
  `PATCH ${DIAGNOSTIC_TEMPLATE}`,
  `PUT ${DIAGNOSTIC_TEMPLATE}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(ALL_ENDPOINTS);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("Diagnostic_CreateOrUpdate");
  });
});

describe("OrchidClient", () => {
  test("diagnosticListByService hits the diagnostics path with api-version, auth and OData parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.diagnosticListByService({ ...SCOPE, filter: "name eq 'a'", top: 10, skip: 2 });
    expect(result).toEqual(DIAGNOSTIC_PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTICS_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits undefined optional query parameters and honours an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "custom-version" });
    await client.diagnosticListByService(SCOPE);
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("diagnosticGet returns the diagnostic entity at the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC, 200, { ETag: "\"abc\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticGet(DIAGNOSTIC_PARAMS);
    expect(result).toEqual(DIAGNOSTIC);
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("diagnosticGetEntityTag performs a HEAD request and exposes the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "\"etag-value\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticGetEntityTag(DIAGNOSTIC_PARAMS);
    expect(result).toEqual({ etag: "\"etag-value\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
  });

  test("diagnosticCreateOrUpdate PUTs the payload with an optional If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC, 201, { ETag: "\"created\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.diagnosticCreateOrUpdate({
      ...DIAGNOSTIC_PARAMS,
      ifMatch: "*",
      parameters: CREATE_BODY,
    });
    expect(result).toEqual(DIAGNOSTIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);

    const created = mockFetch(() => json(DIAGNOSTIC, 201));
    await new OrchidClient({ fetch: created.fetch }).diagnosticCreateOrUpdate({
      ...DIAGNOSTIC_PARAMS,
      parameters: CREATE_BODY,
    });
    expect(created.calls[0]?.headers.has("If-Match")).toBe(false);
  });

  test("diagnosticUpdate PATCHes and diagnosticDelete DELETEs, tolerating empty 204 bodies", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.diagnosticUpdate({ ...DIAGNOSTIC_PARAMS, ifMatch: "\"etag\"", parameters: CREATE_BODY });
    await client.diagnosticDelete({ ...DIAGNOSTIC_PARAMS, ifMatch: "*" });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
    expect(calls[1]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(DIAGNOSTIC_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.diagnosticListByService(SCOPE)).resolves.toEqual(DIAGNOSTIC_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.diagnosticListByService(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(DIAGNOSTIC_TEMPLATE, { ...DIAGNOSTIC_PARAMS, diagnosticId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(DIAGNOSTIC_TEMPLATE, { ...DIAGNOSTIC_PARAMS, serviceName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(DIAGNOSTIC_TEMPLATE, SCOPE)).toThrow("Missing required path parameter");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(DIAGNOSTICS_TEMPLATE, SCOPE)
    ).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(DIAGNOSTIC_PAGE));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.diagnosticListByService(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolves a function access token lazily on each request", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC_PAGE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.diagnosticListByService(SCOPE);
    await client.diagnosticListByService(SCOPE);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.diagnosticGet(DIAGNOSTIC_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual([...ALL_ENDPOINTS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("diagnostic_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_get");
    if (!tool) {
      throw new Error("diagnostic_get tool missing");
    }
    const result = await tool.handler(DIAGNOSTIC_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DIAGNOSTIC));
    expect(calls[0]?.url.pathname).toBe(DIAGNOSTIC_PATH);
  });

  test("diagnostic_list_by_service forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(NEXT_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_list_by_service");
    if (!tool) {
      throw new Error("diagnostic_list_by_service tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.content[0]?.text).toBe(JSON.stringify(NEXT_PAGE));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("diagnostic_create_or_update handler sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(DIAGNOSTIC, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "diagnostic_create_or_update");
    if (!tool) {
      throw new Error("diagnostic_create_or_update tool missing");
    }
    const result = await tool.handler({ ...DIAGNOSTIC_PARAMS, ifMatch: "*", parameters: CREATE_BODY });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CREATE_BODY);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("diagnostic_get", { ...DIAGNOSTIC_PARAMS, serviceName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("diagnostic_delete", DIAGNOSTIC_PARAMS);
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("diagnostic_get", DIAGNOSTIC_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-9"
    );
  });
});
