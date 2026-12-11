import { afterAll, describe, expect, test } from "bun:test";
import { ApiManagementBackendClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
}

const recorded: RecordedCall[] = [];
let pendingStatus: number | null = null;

const server = Bun.serve({
  port: 0,
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const body = await req.text();
    recorded.push({
      method: req.method,
      pathname: url.pathname,
      search: url.searchParams,
      headers: req.headers,
      body,
    });
    if (pendingStatus !== null) {
      const status = pendingStatus;
      pendingStatus = null;
      return new Response(JSON.stringify({ error: { code: "TooManyRequests", message: "slow down" } }), {
        status,
        headers: { "Content-Type": "application/json", "Retry-After": "0" },
      });
    }
    if (url.pathname.endsWith("/missing")) {
      return new Response(JSON.stringify({ error: { code: "NotFound", message: "backend not found" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (req.method === "HEAD") {
      return new Response(null, { status: 200, headers: { ETag: '"etag-1"' } });
    }
    if (req.method === "DELETE") {
      return new Response(null, { status: 200 });
    }
    if (req.method === "POST") {
      return new Response(null, { status: 202 });
    }
    const payload = url.pathname.endsWith("/backends")
      ? { value: [{ id: "b1", name: "backend-1", properties: { url: "https://upstream.example.com" } }] }
      : { id: "b1", name: "backend-1", properties: { url: "https://upstream.example.com", protocol: "http" } };
    return new Response(JSON.stringify(payload), {
      status: req.method === "PUT" ? 201 : 200,
      headers: { "Content-Type": "application/json", ETag: '"etag-1"' },
    });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

function reset(): void {
  recorded.length = 0;
  pendingStatus = null;
}

function makeClient(extra: { maxRetries?: number } = {}): ApiManagementBackendClient {
  return new ApiManagementBackendClient({
    baseUrl,
    token: "test-token",
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: 1,
  });
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg-orchid";
const SVC = "svc-orchid";
const BACKEND = "backend-1";
const COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SVC}/backends`;
const ITEM = `${COLLECTION}/${BACKEND}`;

describe("ApiManagementBackendClient", () => {
  test("listBackends sends api-version, bearer auth and OData query options", async () => {
    reset();
    const client = makeClient();
    const result = await client.listBackends(SUB, RG, SVC, { filter: "name eq 'b1'", top: 5, skip: 1 });
    expect(result.value).toHaveLength(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(COLLECTION);
    expect(call?.search.get("api-version")).toBe("2023-05-01-preview");
    expect(call?.search.get("$filter")).toBe("name eq 'b1'");
    expect(call?.search.get("$top")).toBe("5");
    expect(call?.search.get("$skip")).toBe("1");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getBackendEntityTag issues a HEAD request and reads the ETag header", async () => {
    reset();
    const client = makeClient();
    const result = await client.getBackendEntityTag(SUB, RG, SVC, BACKEND);
    expect(result.etag).toBe('"etag-1"');
    expect(recorded[0]?.method).toBe("HEAD");
    expect(recorded[0]?.pathname).toBe(ITEM);
    expect(recorded[0]?.search.get("api-version")).toBe("2023-05-01-preview");
  });

  test("getBackend returns the backend contract for the item path", async () => {
    reset();
    const client = makeClient();
    const backend = await client.getBackend(SUB, RG, SVC, BACKEND);
    expect(backend.name).toBe("backend-1");
    expect(backend.properties.url).toBe("https://upstream.example.com");
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.pathname).toBe(ITEM);
  });

  test("createOrUpdateBackend PUTs a JSON body with an If-Match header", async () => {
    reset();
    const client = makeClient();
    const body = { properties: { url: "https://upstream.example.com", protocol: "http" } };
    const created = await client.createOrUpdateBackend(SUB, RG, SVC, BACKEND, body, { ifMatch: "*" });
    expect(created.id).toBe("b1");
    const call = recorded[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("updateBackend PATCHes only the supplied update parameters", async () => {
    reset();
    const client = makeClient();
    await client.updateBackend(SUB, RG, SVC, BACKEND, { title: "primary" });
    expect(recorded[0]?.method).toBe("PATCH");
    expect(recorded[0]?.pathname).toBe(ITEM);
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ title: "primary" });
  });

  test("deleteBackend issues a DELETE with If-Match", async () => {
    reset();
    const client = makeClient();
    await expect(client.deleteBackend(SUB, RG, SVC, BACKEND, { ifMatch: '"etag-1"' })).resolves.toBeUndefined();
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.pathname).toBe(ITEM);
    expect(recorded[0]?.headers.get("If-Match")).toBe('"etag-1"');
  });

  test("reconnectBackend POSTs the reconnect contract and accepts 202", async () => {
    reset();
    const client = makeClient();
    await expect(client.reconnectBackend(SUB, RG, SVC, BACKEND, { after: "PT2M" })).resolves.toBeUndefined();
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.pathname).toBe(`${ITEM}/reconnect`);
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ after: "PT2M" });
  });

  test("surfaces ApiManagementError with status and parsed body", async () => {
    reset();
    const client = makeClient();
    const caught = await client
      .getBackend(SUB, RG, SVC, "missing")
      .then(() => null)
      .catch((err: unknown) => err);
    expect(caught instanceof ApiManagementError).toBe(true);
    const apiError = caught as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("NotFound");
  });

  test("retries a 429 response honouring Retry-After", async () => {
    reset();
    pendingStatus = 429;
    const client = makeClient({ maxRetries: 1 });
    const backend = await client.getBackend(SUB, RG, SVC, BACKEND);
    expect(backend.name).toBe("backend-1");
    expect(recorded).toHaveLength(2);
  });
});

describe("buildUrl", () => {
  test("interpolates path parameters and appends query values", () => {
    const url = new URL(buildUrl(baseUrl, "/subscriptions/{subscriptionId}/backends", { subscriptionId: SUB }, { $top: 1 }));
    expect(url.origin).toBe(baseUrl);
    expect(url.pathname).toBe(`/subscriptions/${SUB}/backends`);
    expect(url.searchParams.get("$top")).toBe("1");
  });

  test("rejects traversal, missing parameters and non-http protocols", () => {
    expect(() => buildUrl(baseUrl, "/backends/{backendId}", { backendId: "../admin" })).toThrow();
    expect(() => buildUrl(baseUrl, "/backends/{backendId}", {})).toThrow("Missing required path parameter: backendId");
    expect(() => buildUrl("file:///etc/passwd", "/backends")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("create_or_update_backend handler validates input and reaches the SDK", async () => {
    reset();
    const client = makeClient();
    const body = { properties: { url: "https://upstream.example.com" } };
    const result = await callMcpTool(
      "create_or_update_backend",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND, ifMatch: "*", body },
      client
    );
    expect((result as { id: string }).id).toBe("b1");
    expect(recorded[0]?.method).toBe("PUT");
    expect(recorded[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual(body);
  });

  test("list_backends handler forwards OData options", async () => {
    reset();
    const client = makeClient();
    const result = await callMcpTool(
      "list_backends",
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, $top: 2 },
      client
    );
    expect((result as { value: unknown[] }).value).toHaveLength(1);
    expect(recorded[0]?.search.get("$top")).toBe("2");
  });

  test("rejects arguments violating the strict schema and unknown tool names", async () => {
    const client = makeClient();
    const tool = MCP_TOOLS_BY_NAME.get("get_backend");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC }).success).toBe(
      false
    );
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SVC, backendId: BACKEND })
        .success
    ).toBe(true);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
