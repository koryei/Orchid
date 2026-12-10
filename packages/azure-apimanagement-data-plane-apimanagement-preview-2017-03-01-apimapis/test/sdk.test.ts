import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApimApisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SPEC_ENDPOINTS = [
  "GET /apis",
  "GET /apis/{apiId}",
  "PUT /apis/{apiId}",
  "PATCH /apis/{apiId}",
  "DELETE /apis/{apiId}",
  "GET /apis/{apiId}/operations",
  "GET /apis/{apiId}/operations/{operationId}",
  "PUT /apis/{apiId}/operations/{operationId}",
  "PATCH /apis/{apiId}/operations/{operationId}",
  "DELETE /apis/{apiId}/operations/{operationId}",
  "GET /apis/{apiId}/operations/{operationId}/policies",
  "GET /apis/{apiId}/operations/{operationId}/policies/{policyId}",
  "PUT /apis/{apiId}/operations/{operationId}/policies/{policyId}",
  "DELETE /apis/{apiId}/operations/{operationId}/policies/{policyId}",
  "GET /apis/{apiId}/products",
  "GET /apis/{apiId}/policies",
  "GET /apis/{apiId}/policies/{policyId}",
  "PUT /apis/{apiId}/policies/{policyId}",
  "DELETE /apis/{apiId}/policies/{policyId}",
  "GET /apis/{apiId}/schemas",
  "GET /apis/{apiId}/schemas/{schemaId}",
  "PUT /apis/{apiId}/schemas/{schemaId}",
  "DELETE /apis/{apiId}/schemas/{schemaId}",
  "GET /apis/{apiId}?export=true",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Apis spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ApimApisClient", () => {
  test("listApis sends $filter/$top/$skip plus api-version and the auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ id: "/apis/a" }], count: 1 }));
    const client = new ApimApisClient({ fetch, apiKey: "key-123" });
    const result = await client.listApis({ filter: "name eq 'a'", top: 5, skip: 2 });
    expect(result.count).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getApi expands and encodes the apiId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "my api" }));
    const client = new ApimApisClient({ fetch });
    const api = await client.getApi("my api/1");
    expect(api).toEqual({ name: "my api" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis/my%20api%2F1");
  });

  test("createOrUpdateApi sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "/apis/a" }, 201));
    const client = new ApimApisClient({ fetch });
    await client.createOrUpdateApi("a", { path: "a", displayName: "A" }, { ifMatch: "*" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ path: "a", displayName: "A" });
  });

  test("updateApi and deleteApi resolve void on 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = createClient({ fetch });
    await expect(client.updateApi("a", { displayName: "B" }, { ifMatch: "etag-1" })).resolves.toBeUndefined();
    await expect(client.deleteApi("a", { ifMatch: "etag-1" })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls.every((c) => c.headers.get("If-Match") === "etag-1")).toBe(true);
  });

  test("operation CRUD hits the nested operation paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : call === 2 ? json({ name: "op" }) : empty(204)
    );
    const client = new ApimApisClient({ fetch });
    await client.listOperations("a", { top: 1 });
    await client.getOperation("a", "op1");
    await client.deleteOperation("a", "op1", { ifMatch: "*" });
    expect(calls[0]?.url).toContain("/apis/a/operations?%24top=1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/apis/a/operations/op1");
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("operation policy get/put/delete round-trip with a raw XML policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "<policies/>" }));
    const client = new ApimApisClient({ fetch });
    await client.getOperationPolicy("a", "op1", "policy");
    await client.createOrUpdateOperationPolicy("a", "op1", "policy", "<policies/>", { ifMatch: "*" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/apis/a/operations/op1/policies/policy");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.body).toBe("<policies/>");
  });

  test("exportApi sets export=true and the requested Accept format", async () => {
    const { fetch, calls } = mockFetch(() => json({ link: "https://blob.test/x?sv=1" }));
    const client = new ApimApisClient({ fetch });
    const result = await client.exportApi("a", "application/vnd.swagger.link+json");
    expect(result.link).toBe("https://blob.test/x?sv=1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis/a");
    expect(url.searchParams.get("export")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.swagger.link+json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ApimApisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listApis()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ApimApisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApis().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new ApimApisClient({ fetch, maxRetries: 3 });
    await expect(client.getApi("a")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApimApisClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listApis({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new ApimApisClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apis")).toThrow("Unsupported protocol");
    expect(() => client.expandPath("/apis/{apiId}", {})).toThrow("Missing path parameter: apiId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("api_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ id: "/apis/a" }] }));
    const tools = createMcpTools(new ApimApisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_list");
    if (!tool) {
      throw new Error("api_list tool missing");
    }
    const result = await tool.handler({ top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"id\":\"/apis/a\"}]}");
  });

  test("api_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new ApimApisClient({ fetch }));
    const invalid = await server.callTool("api_get", { apiId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_get", { apiId: "a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("api_delete handler forwards If-Match and returns the empty body as null", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new ApimApisClient({ fetch }));
    const result = await server.callTool("api_delete", { apiId: "a", ifMatch: "*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ApimApisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
