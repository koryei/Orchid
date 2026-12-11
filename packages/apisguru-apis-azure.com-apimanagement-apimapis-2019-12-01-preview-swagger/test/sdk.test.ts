import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/index";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const PATH_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
} as const;

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(SDK_ENDPOINTS.length).toBe(73);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET ${SERVICE_ROOT}/apis`);
    expect(keys).toContain(`HEAD ${SERVICE_ROOT}/apis/{apiId}/operations/{operationId}/policies/{policyId}`);
    expect(keys).toContain(`PUT ${SERVICE_ROOT}/apis/{apiId}/policies/{policyId}`);
  });
});

describe("OrchidClient", () => {
  test("apiListByService hits the apis path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "echo-api" }] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.apiListByService({ path: PATH_PARAMS });
    expect(result.ok).toBe(true);
    expect(result.body).toEqual({ value: [{ name: "echo-api" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/apis`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("forwards optional query parameters and omits undefined ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.apiListByService({
      path: PATH_PARAMS,
      query: { $filter: "name eq 'echo'", $top: 10, $skip: 0, expandApiVersionSet: false },
    });
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'echo'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("0");
    expect(params?.get("expandApiVersionSet")).toBe("false");
    expect(params?.has("tags")).toBe(false);
  });

  test("sends JSON bodies and If-Match headers for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "echo-api" }, 200, { ETag: "abc" }));
    const client = new OrchidClient({ fetch });
    const result = await client.apiCreateOrUpdate({
      path: { ...PATH_PARAMS, apiId: "echo-api" },
      headers: { "If-Match": "*" },
      body: { properties: { path: "echo", displayName: "Echo" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { path: "echo", displayName: "Echo" } });
    expect(result.headers["etag"]).toBe("abc");
  });

  test("supports HEAD operations returning empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "v1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.apiGetEntityTag({ path: { ...PATH_PARAMS, apiId: "echo-api" } });
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
    expect(result.body).toBeUndefined();
  });

  test("rejects missing required path, query and header parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.apiGet({ path: { subscriptionId: "subid" } })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(client.apiUpdate({ path: { ...PATH_PARAMS, apiId: "echo-api" }, body: {} })).rejects.toThrow(
      "Missing required header: If-Match"
    );
    expect(OrchidClient.operation("Api_Get")?.method).toBe("GET");
    expect(OrchidClient.operation("Not_A_Real_Operation")).toBeUndefined();
  });

  test("retries 429 honouring Retry-After and surfaces ApiError after 503 exhaustion", async () => {
    const retry = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch: retry.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiListByService({ path: PATH_PARAMS })).resolves.toMatchObject({ ok: true });
    expect(retry.calls).toHaveLength(2);

    const failing = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const failingClient = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient.apiListByService({ path: PATH_PARAMS }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.apiListByService({ path: PATH_PARAMS })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const malformedClient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(malformedClient.apiListByService({ path: PATH_PARAMS })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(`${SERVICE_ROOT}/apis`, { ...PATH_PARAMS, resourceGroupName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(`${SERVICE_ROOT}/apis`, { subscriptionId: "subid" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/apis")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const crlf = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(crlf.apiListByService({ path: PATH_PARAMS })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.apiListByService({ path: PATH_PARAMS, signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(names).toContain("api_list_by_service");
  });

  test("api_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "echo-api" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_list_by_service");
    if (!tool) {
      throw new Error("api_list_by_service tool missing");
    }
    const result = await tool.handler({ ...PATH_PARAMS, $top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "echo-api" }] }));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("api_get", { ...PATH_PARAMS, apiId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_get", { ...PATH_PARAMS, apiId: "echo-api" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-apimanagement-apimapis-2019-12-01-preview-swagger");
  });
});
