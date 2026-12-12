import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedRequest {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

interface MockResponse {
  status?: number;
  body?: unknown;
  raw?: string;
  headers?: Record<string, string>;
}

type Route = (request: RecordedRequest, attempt: number) => MockResponse;

const recorded: RecordedRequest[] = [];
let route: Route = () => ({ body: {} });
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      const entry: RecordedRequest = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      };
      recorded.push(entry);
      const result = route(entry, recorded.length);
      const headers = new Headers(result.headers ?? { "Content-Type": "application/json" });
      const payload = result.raw ?? (result.body === undefined ? "" : JSON.stringify(result.body));
      return new Response(result.status === 204 ? null : payload, {
        status: result.status ?? 200,
        headers,
      });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

function reset(next: Route): void {
  recorded.length = 0;
  route = next;
}

const SERVICE = {
  subscriptionId: "0000-1111",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
  workspaceId: "orchid-ws",
};

const WORKSPACE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}";

const WORKSPACE_PREFIX =
  "/subscriptions/0000-1111/resourceGroups/orchid-rg/providers/Microsoft.ApiManagement/service/orchid-apim/workspaces/orchid-ws";

function makeClient(accessToken?: string): OrchidClient {
  return new OrchidClient({ baseUrl, accessToken, maxRetries: 1, baseDelayMs: 1 });
}

describe("SDK client", () => {
  test("lists workspace diagnostics with api-version, bearer token and OData params", async () => {
    reset(() => ({ body: { count: 1, value: [{ name: "applicationinsights" }] } }));
    const result = await makeClient("secret-token").call<{
      count?: number;
      value?: readonly { name?: string }[];
    }>("WorkspaceDiagnostic_ListByWorkspace", { ...SERVICE, "$filter": "name eq 'x'", "$top": 5 });

    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("applicationinsights");
    const request = recorded[0];
    expect(request?.method).toBe("GET");
    expect(request?.pathname).toBe(`${WORKSPACE_PREFIX}/diagnostics`);
    expect(request?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(request?.search.get("api-version")).toBe("2023-09-01-preview");
    expect(request?.search.get("$top")).toBe("5");
    expect(request?.search.get("$filter")).toBe("name eq 'x'");
  });

  test("omits empty query values and honors an apiVersion override", async () => {
    reset(() => ({ body: { value: [] } }));
    await makeClient().call("WorkspaceApiDiagnostic_ListByWorkspace", {
      ...SERVICE,
      apiId: "echo",
      "$filter": "",
      "$skip": 0,
      apiVersion: "2024-01-01",
    });

    const request = recorded[0];
    expect(request?.search.get("api-version")).toBe("2024-01-01");
    expect(request?.search.has("$filter")).toBe(false);
    expect(request?.search.get("$skip")).toBe("0");
    expect(request?.pathname).toBe(`${WORKSPACE_PREFIX}/apis/echo/diagnostics`);
  });

  test("issues a HEAD request for the entity tag operation", async () => {
    reset(() => ({ status: 200, headers: { ETag: "W/\"abc\"" } }));
    const result = await makeClient().call("WorkspaceDiagnostic_GetEntityTag", {
      ...SERVICE,
      diagnosticId: "applicationinsights",
    });

    expect(result).toBeUndefined();
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.pathname).toBe(`${WORKSPACE_PREFIX}/diagnostics/applicationinsights`);
  });

  test("gets a single diagnostic with its identifier encoded in the path", async () => {
    reset(() => ({ body: { name: "applicationinsights", properties: { loggerId: "/loggers/app" } } }));
    const result = await makeClient().call<{ name?: string }>("WorkspaceDiagnostic_Get", {
      ...SERVICE,
      diagnosticId: "application insights",
    });

    expect(result.name).toBe("applicationinsights");
    expect(recorded[0]?.pathname).toBe(
      `${WORKSPACE_PREFIX}/diagnostics/application%20insights`
    );
  });

  test("sends If-Match header and JSON body on PUT create-or-update", async () => {
    reset(() => ({ status: 201, body: { id: "/diagnostics/appinsights" } }));
    const created = await makeClient().call<{ id?: string }>(
      "WorkspaceDiagnostic_CreateOrUpdate",
      { ...SERVICE, diagnosticId: "appinsights", ifMatch: "*" },
      { body: { properties: { alwaysLog: "allErrors", loggerId: "/loggers/app" } } }
    );

    expect(created.id).toBe("/diagnostics/appinsights");
    const request = recorded[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("If-Match")).toBe("*");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}").properties.loggerId).toBe("/loggers/app");
  });

  test("gets the entity tag of an API diagnostic", async () => {
    reset(() => ({ status: 200, headers: { ETag: "W/\"api-tag\"" } }));
    const result = await makeClient().call("WorkspaceApiDiagnostic_GetEntityTag", {
      ...SERVICE,
      apiId: "echo",
      diagnosticId: "appinsights",
    });

    expect(result).toBeUndefined();
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.pathname).toBe(`${WORKSPACE_PREFIX}/apis/echo/diagnostics/appinsights`);
  });

  test("creates an API diagnostic without If-Match", async () => {
    reset(() => ({ status: 201, body: { name: "appinsights" } }));
    const created = await makeClient().call<{ name?: string }>(
      "WorkspaceApiDiagnostic_CreateOrUpdate",
      { ...SERVICE, apiId: "echo", diagnosticId: "appinsights" },
      { body: { properties: { metrics: true } } }
    );

    expect(created.name).toBe("appinsights");
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("If-Match")).toBeNull();
    expect(recorded[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("PATCHes an API diagnostic and DELETEs it with 204 No Content", async () => {
    reset((request) => (request.method === "PATCH" ? { body: { name: "appinsights" } } : { status: 204 }));
    const client = makeClient();
    const updated = await client.call<{ name?: string }>(
      "WorkspaceApiDiagnostic_Update",
      { ...SERVICE, apiId: "echo", diagnosticId: "appinsights", ifMatch: "etag-1" },
      { body: { properties: { verbosity: "information" } } }
    );
    expect(updated.name).toBe("appinsights");

    const deleted = await client.call("WorkspaceApiDiagnostic_Delete", {
      ...SERVICE,
      apiId: "echo",
      diagnosticId: "appinsights",
      ifMatch: "*",
    });
    expect(deleted).toBeUndefined();
    expect(recorded.map((entry) => entry.method)).toEqual(["PATCH", "DELETE"]);
    expect(recorded[0]?.pathname).toBe(`${WORKSPACE_PREFIX}/apis/echo/diagnostics/appinsights`);
    expect(recorded[1]?.headers.get("If-Match")).toBe("*");
  });

  test("retries on 429 honoring Retry-After and then succeeds", async () => {
    reset((_request, attempt) =>
      attempt === 1
        ? { status: 429, headers: { "Retry-After": "0" }, body: { code: "TooManyRequests" } }
        : { body: { value: [] } }
    );
    const result = await makeClient().call<{ value?: readonly unknown[] }>(
      "WorkspaceApiDiagnostic_ListByWorkspace",
      { ...SERVICE, apiId: "echo" }
    );

    expect(result.value).toEqual([]);
    expect(recorded).toHaveLength(2);
  });

  test("retries on 503 and surfaces ApiError once retries are exhausted", async () => {
    reset(() => ({ status: 503, body: { message: "unavailable" } }));
    const client = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });

    await expect(
      client.call("WorkspaceDiagnostic_Get", { ...SERVICE, diagnosticId: "d" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(recorded).toHaveLength(2);
  });

  test("does not retry a non-retryable 404", async () => {
    reset(() => ({ status: 404, body: { code: "NotFound" } }));
    const error = await makeClient()
      .call("WorkspaceDiagnostic_Get", { ...SERVICE, diagnosticId: "missing" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(recorded).toHaveLength(1);
  });

  test("rejects unsafe path parameters (path traversal)", async () => {
    reset(() => ({ body: {} }));
    await expect(
      makeClient().call("WorkspaceDiagnostic_Get", { ...SERVICE, diagnosticId: "../../etc/passwd" })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(recorded).toHaveLength(0);
  });

  test("rejects missing required path parameters before any request", async () => {
    reset(() => ({ body: {} }));
    await expect(makeClient().call("WorkspaceDiagnostic_Get", SERVICE)).rejects.toThrow(
      /Missing required path parameter: diagnosticId/
    );
    expect(recorded).toHaveLength(0);
  });

  test("rejects unsupported base URL protocols (SSRF)", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/diagnostics")).toThrow(/Unsupported protocol/);
  });

  test("rejects CRLF injection in header values", async () => {
    reset(() => ({ body: {} }));
    const client = new OrchidClient({ baseUrl, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.call("WorkspaceDiagnostic_ListByWorkspace", SERVICE)).rejects.toThrow(/CRLF/);
  });

  test("aborts a hanging request through the timeout signal", async () => {
    reset(() => ({ body: {} }));
    const hanging = new OrchidClient({
      baseUrl,
      maxRetries: 0,
      timeoutMs: 5,
      fetch: (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    });

    await expect(hanging.call("WorkspaceDiagnostic_ListByWorkspace", SERVICE)).rejects.toThrow(/aborted/);
  });

  test("throws ApiError on a malformed JSON success payload", async () => {
    reset(() => ({ raw: "{not-json" }));
    await expect(makeClient().call("WorkspaceDiagnostic_ListByWorkspace", SERVICE)).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("resolves an async token provider for every request", async () => {
    reset(() => ({ body: {} }));
    let calls = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });

    await client.call("WorkspaceDiagnostic_ListByWorkspace", SERVICE);
    await client.call("WorkspaceDiagnostic_ListByWorkspace", SERVICE);

    expect(recorded.map((entry) => entry.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
  });

  test("exposes 100% of the OpenAPI operations in SDK_ENDPOINTS", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has(`GET ${WORKSPACE_TEMPLATE}/diagnostics`)).toBe(true);
    expect(keys.has(`HEAD ${WORKSPACE_TEMPLATE}/diagnostics/{diagnosticId}`)).toBe(true);
    expect(keys.has(`PATCH ${WORKSPACE_TEMPLATE}/diagnostics/{diagnosticId}`)).toBe(true);
    expect(keys.has(`GET ${WORKSPACE_TEMPLATE}/apis/{apiId}/diagnostics`)).toBe(true);
    expect(keys.has(`HEAD ${WORKSPACE_TEMPLATE}/apis/{apiId}/diagnostics/{diagnosticId}`)).toBe(true);
    expect(keys.has(`DELETE ${WORKSPACE_TEMPLATE}/apis/{apiId}/diagnostics/{diagnosticId}`)).toBe(true);
  });

  test("rejects unknown operation ids", async () => {
    reset(() => ({ body: {} }));
    await expect(makeClient().call("Nope_NotAnOperation", SERVICE)).rejects.toThrow(/Unknown operation/);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("invokes the SDK through a tool handler", async () => {
    reset(() => ({ body: { value: [{ name: "appinsights" }] } }));
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "WorkspaceDiagnostic_ListByWorkspace");
    expect(tool).toBeDefined();

    const result = await tool?.handler(SERVICE);

    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("appinsights");
    expect(recorded[0]?.search.get("api-version")).toBe("2023-09-01-preview");
  });

  test("passes the body through the tool handler", async () => {
    reset(() => ({ status: 200, body: { name: "appinsights" } }));
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "WorkspaceDiagnostic_Update");
    expect(tool).toBeDefined();

    const result = await tool?.handler({
      ...SERVICE,
      diagnosticId: "appinsights",
      ifMatch: "*",
      body: { properties: { metrics: true } },
    });

    expect(result?.isError).toBeUndefined();
    expect(recorded[0]?.method).toBe("PATCH");
    expect(JSON.parse(recorded[0]?.body ?? "{}").properties.metrics).toBe(true);
  });

  test("rejects unknown extra properties through the strict schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "WorkspaceDiagnostic_Get");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ ...SERVICE, diagnosticId: "d", bogus: 1 });
    expect(parsed?.success).toBe(false);
  });

  test("requires If-Match for updates and deletes", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "WorkspaceDiagnostic_Delete");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ ...SERVICE, diagnosticId: "d" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SERVICE, diagnosticId: "d", ifMatch: "*" }).success).toBe(
      true
    );
  });

  test("returns isError for invalid tool input without calling the API", async () => {
    reset(() => ({ body: {} }));
    const server = createMcpServer(makeClient());

    const result = await server.callTool("workspace_diagnostic_get", { subscriptionId: "" });

    expect(result.isError).toBe(true);
    expect(recorded).toHaveLength(0);
  });

  test("returns isError for an unknown tool name", async () => {
    reset(() => ({ body: {} }));
    const server = createMcpServer(makeClient());

    const result = await server.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("surfaces API failures as tool errors", async () => {
    reset(() => ({ status: 404, body: { message: "not found" } }));
    const server = createMcpServer(makeClient());

    const result = await server.callTool("workspace_diagnostic_get", {
      ...SERVICE,
      diagnosticId: "missing",
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404");
  });

  test("lists tools with descriptions and schemas", () => {
    const server = createMcpServer(makeClient());
    const listed = server.listTools();

    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed.every((entry) => entry.description.length > 0)).toBe(true);
    expect(server.version).toBe("0.0.1");
  });
});
