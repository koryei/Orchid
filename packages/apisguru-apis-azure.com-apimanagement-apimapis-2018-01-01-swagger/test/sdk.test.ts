import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_SERVER,
  MCP_TOOLS,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
  type OperationId,
} from "../src/index";

const SERVICE =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";

const SCOPE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

interface Call {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface Reply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(replies: readonly Reply[]): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    calls.push({
      method: init?.method ?? "GET",
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const reply = replies[Math.min(index, replies.length - 1)] ?? {};
    index += 1;
    return new Response(reply.body ?? "", {
      status: reply.status ?? 200,
      headers: reply.headers ?? {},
    });
  };
  return { fetch: fetchImpl, calls };
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK_ENDPOINTS", () => {
  test("covers every operation exactly once and never duplicates a method/path pair", () => {
    expect(SDK_ENDPOINTS.length).toBe(Object.keys(OPERATIONS).length);
    const seen = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const key = `${endpoint.method} ${endpoint.path}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(seen.size).toBe(SDK_ENDPOINTS.length);
  });

  test("includes the paths and verbs defined by the OpenAPI document", () => {
    const methods = new Set<string>(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(methods.has(`GET ${SCOPE_TEMPLATE}/apis`)).toBe(true);
    expect(methods.has(`GET ${SCOPE_TEMPLATE}/apisByTags`)).toBe(true);
    expect(methods.has(`PUT ${SCOPE_TEMPLATE}/apis/{apiId}`)).toBe(true);
    expect(methods.has(`HEAD ${SCOPE_TEMPLATE}/apis/{apiId}`)).toBe(true);
    expect(methods.has(`PATCH ${SCOPE_TEMPLATE}/apis/{apiId}`)).toBe(true);
    expect(methods.has(`DELETE ${SCOPE_TEMPLATE}/apis/{apiId}`)).toBe(true);
    expect(methods.has(`GET ${SCOPE_TEMPLATE}/apis/{apiId}/operations/{operationId}/policies`)).toBe(true);
    expect(methods.has(`PUT ${SCOPE_TEMPLATE}/apis/{apiId}/operations/{operationId}/policies/{policyId}`)).toBe(true);
    expect(methods.has(`HEAD ${SCOPE_TEMPLATE}/apis/{apiId}/diagnostics/{diagnosticId}/loggers/{loggerid}`)).toBe(true);
    expect(methods.has(`PUT ${SCOPE_TEMPLATE}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}`)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("GET builds the URL with api-version, query parameters and auth headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ value: [{ name: "a1" }], nextLink: "" }) }]);
    const client = new OrchidClient({
      baseUrl: "https://management.azure.com",
      accessToken: "token-1",
      subscriptionKey: "key-1",
      fetch,
    });
    const page = await client.invoke<"Api_ListByService", { value: { name: string }[] }>("Api_ListByService", {
      ...scope,
      filter: "name eq 'a1'",
      top: 5,
      skip: 2,
    });
    expect(page.value[0]?.name).toBe("a1");
    expect(calls.length).toBe(1);
    const call = calls[0]!;
    expect(call.method).toBe("GET");
    expect(call.url.pathname).toBe(`${SERVICE}/apis`);
    expect(call.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(call.url.searchParams.get("$filter")).toBe("name eq 'a1'");
    expect(call.url.searchParams.get("$top")).toBe("5");
    expect(call.url.searchParams.get("$skip")).toBe("2");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.headers.get("Ocp-Apim-Subscription-Key")).toBe("key-1");
    expect(call.body).toBeUndefined();
  });

  test("PUT sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "a1" }) }]);
    const client = new OrchidClient({ fetch });
    const result = await client.invoke<"Api_CreateOrUpdate", { name: string }>(
      "Api_CreateOrUpdate",
      { ...scope, apiId: "a1", ifMatch: "*" },
      { body: { properties: { displayName: "api" } } }
    );
    expect(result.name).toBe("a1");
    const call = calls[0]!;
    expect(call.method).toBe("PUT");
    expect(call.url.pathname).toBe(`${SERVICE}/apis/a1`);
    expect(call.headers.get("If-Match")).toBe("*");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ properties: { displayName: "api" } });
  });

  test("HEAD returns the entity tag from the ETag header", async () => {
    const { fetch } = mockFetch([{ headers: { ETag: "W/\"abc\"" } }]);
    const client = new OrchidClient({ fetch });
    const etag = await client.invoke<"Api_GetEntityTag", { etag: string | null }>("Api_GetEntityTag", {
      ...scope,
      apiId: "a1",
    });
    expect(etag.etag).toBe("W/\"abc\"");
  });

  test("DELETE resolves without a body", async () => {
    const { fetch, calls } = mockFetch([{ status: 204 }]);
    const client = new OrchidClient({ fetch });
    await client.invoke("Api_Delete", { ...scope, apiId: "a1", deleteRevisions: true });
    expect(calls[0]!.method).toBe("DELETE");
    expect(calls[0]!.url.searchParams.get("deleteRevisions")).toBe("true");
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "Retry-After": "0" } },
      { body: JSON.stringify({ name: "a1" }) },
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const api = await client.invoke<"Api_Get", { name: string }>("Api_Get", { ...scope, apiId: "a1" });
    expect(api.name).toBe("a1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { code: "NotFound" } }) }]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client
      .invoke("Api_Get", { ...scope, apiId: "a1" })
      .then(() => null)
      .catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(404);
  });

  test("follows nextLink when collecting every page", async () => {
    const nextLink = `https://management.azure.com${SERVICE}/apis?$top=1&$skiptoken=page2`;
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ value: [{ name: "a1" }], nextLink }) },
      { body: JSON.stringify({ value: [{ name: "a2" }] }) },
    ]);
    const client = new OrchidClient({ fetch });
    const all = await client.listAll<"Api_ListByService", { name: string }>("Api_ListByService", scope);
    expect(all.map((api) => api.name)).toEqual(["a1", "a2"]);
    expect(calls.length).toBe(2);
    expect(calls[1]!.url.searchParams.get("$skiptoken")).toBe("page2");
  });

  test("rejects path traversal and CRLF header injection", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    expect(() => client.invoke("Api_Get", { ...scope, apiId: "../secrets" })).toThrow(/Unsafe path parameter/);
    await expect(client.invoke("Api_Get", { ...scope, apiId: "a1" })).rejects.toThrow(/CRLF/);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per operation", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const names = new Set<string>(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    const pairs = new Set<string>(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(pairs.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse).toBeFunction();
      expect(tool.handler).toBeFunction();
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("callTool executes the underlying SDK request", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ name: "a1" }) }]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("api_get", { ...scope, apiId: "a1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "a1" }));
    expect(calls[0]!.url.pathname).toBe(`${SERVICE}/apis/a1`);
  });

  test("callTool rejects invalid input with a strict schema error", async () => {
    const result = await MCP_SERVER.callTool("api_get", { ...scope, apiId: "a1", unexpected: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("callTool reports unknown tools", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("callTool forwards the body and surfaces API errors", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ name: "a1" }) },
      { status: 500, body: JSON.stringify({ error: { code: "Boom" } }) },
    ]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ok = await server.callTool("api_create_or_update", {
      ...scope,
      apiId: "a1",
      body: { properties: { displayName: "api" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual({ properties: { displayName: "api" } });
    const failed = await server.callTool("api_get", { ...scope, apiId: "a1" });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("500");
  });

  test("every tool maps back to its operationId", () => {
    for (const tool of MCP_TOOLS) {
      const operation = OPERATIONS[tool.operationId as OperationId];
      expect(tool.method).toBe(operation.method);
      expect(tool.path).toBe(operation.path);
    }
  });
});
