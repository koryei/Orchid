import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SDK_ENDPOINTS, SERVICE_PATH } from "../src/client";

interface Recorded {
  url: string;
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "svc-1",
};

const servicePath = SERVICE_PATH.replace("{subscriptionId}", "sub-1")
  .replace("{resourceGroupName}", "rg-1")
  .replace("{serviceName}", "svc-1");

describe("ApiManagementClient", () => {
  test("apiListByService builds the ARM URL with api-version and query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "echo" }], nextLink: null }));
    const client = new ApiManagementClient({ fetch, ...scope, accessToken: "token-1" });
    const result = await client.apiListByService({ query: { "$top": 5, tags: "team" } });
    expect(result).toEqual({ value: [{ name: "echo" }], nextLink: null });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${servicePath}/apis`);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("tags")).toBe("team");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("apiCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "echo" }, 201, { ETag: "etag-1" }));
    const client = createClient({ fetch, ...scope });
    const body = { properties: { displayName: "Echo", path: "echo" } };
    const result = await client.apiCreateOrUpdate({ pathParams: { apiId: "echo" }, body, ifMatch: "*" });
    expect(result).toEqual({ name: "echo" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePath}/apis/echo`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("apiGetEntityTag returns status and ETag from a HEAD response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = new ApiManagementClient({ fetch, ...scope });
    const state = await client.apiGetEntityTag({ pathParams: { apiId: "echo" } });
    expect(state).toEqual({ status: 200, etag: "W/\"abc\"" });
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("apiDelete resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApiManagementClient({ fetch, ...scope });
    await expect(
      client.apiDelete({ pathParams: { apiId: "echo" }, query: { deleteRevisions: true } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("deleteRevisions")).toBe("true");
  });

  test("apiExportGet keeps the fixed export=true query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: { link: "https://blob" } }));
    const client = new ApiManagementClient({ fetch, ...scope });
    await client.apiExportGet({ pathParams: { apiId: "echo" }, query: { format: "openapi-link" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("export")).toBe("true");
    expect(url.searchParams.get("format")).toBe("openapi-link");
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApiManagementClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.apiListByService()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new ApiManagementClient({ fetch, ...scope, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.apiListByService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new ApiManagementClient({ fetch, ...scope, maxRetries: 3 });
    await expect(client.apiGet({ pathParams: { apiId: "missing" } })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new ApiManagementClient({ fetch, ...scope, maxRetries: 0 });
    await expect(client.apiGet({ pathParams: { apiId: "echo" } })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal values and missing path parameters", () => {
    const client = new ApiManagementClient({ ...scope });
    expect(() => client.buildUrl("/apis/{apiId}", { apiId: "../../subscriptions" })).toThrow(
      "Invalid path parameter value"
    );
    expect(() => client.buildUrl("/apis/{apiId}", {})).toThrow("Missing path parameter: apiId");
  });

  test("rejects non-http base URLs", () => {
    const client = new ApiManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apis")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ApiManagementClient({ fetch, ...scope, accessToken: "token\r\nX-Injected: 1" });
    await expect(client.apiListByService()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApiManagementClient({ fetch: fetchImpl, ...scope, maxRetries: 0 });
    await expect(client.apiListByService({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "echo", properties: { path: "echo" } }));
    const tools = createMcpTools(new ApiManagementClient({ fetch, ...scope }));
    const tool = tools.find((entry) => entry.operationId === "Api_Get");
    if (!tool) {
      throw new Error("Api_Get tool missing");
    }
    const result = await tool.handler({ apiId: "echo" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "echo", properties: { path: "echo" } }));
  });

  test("api_create_or_update requires apiId and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "echo" }, 200));
    const server = createMcpServer(new ApiManagementClient({ fetch, ...scope }));
    const invalid = await server.callTool("api_create_or_update", { body: { properties: {} } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("api_create_or_update", {
      apiId: "echo",
      body: { properties: { path: "echo" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.body).toBe(JSON.stringify({ properties: { path: "echo" } }));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("reports HTTP failures as tool errors and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new ApiManagementClient({ fetch, ...scope }));
    const failure = await server.callTool("api_get", { apiId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
