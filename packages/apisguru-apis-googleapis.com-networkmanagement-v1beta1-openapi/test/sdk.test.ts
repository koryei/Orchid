import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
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

const BASE = "https://networkmanagement.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "GET /v1beta1/{name}/operations",
      "POST /v1beta1/{name}:cancel",
      "POST /v1beta1/{name}:rerun",
      "GET /v1beta1/{parent}/connectivityTests",
      "POST /v1beta1/{parent}/connectivityTests",
      "GET /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLocations expands the path template and forwards query params", async () => {
    const payload = { locations: [{ name: "projects/demo/locations/global", locationId: "global" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listLocations({ name: "projects/demo", pageSize: 10, filter: "displayName=global" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1beta1/projects/demo/locations");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("displayName=global");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation encodes multi-segment resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const client = createClient({ fetch });
    const operation = await client.getOperation({ name: "projects/demo/locations/global/operations/abc" });
    expect(operation.done).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/demo/locations/global/operations/abc");
  });

  test("createConnectivityTest sends a JSON body and testId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create" }));
    const client = new OrchidClient({ fetch });
    await client.createConnectivityTest({
      parent: "projects/demo/locations/global",
      testId: "test-1",
      body: { name: "projects/demo/locations/global/connectivityTests/test-1", protocol: "TCP" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1beta1/projects/demo/locations/global/connectivityTests");
    expect(url.searchParams.get("testId")).toBe("test-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "projects/demo/locations/global/connectivityTests/test-1",
      protocol: "TCP",
    });
  });

  test("setIamPolicy posts the policy body and returns the policy", async () => {
    const policy = { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }] };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    const result = await client.setIamPolicy({
      resource: "projects/demo/locations/global/connectivityTests/test-1",
      body: { policy, updateMask: "bindings" },
    });
    expect(result).toEqual(policy);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1beta1/projects/demo/locations/global/connectivityTests/test-1:setIamPolicy"
    );
  });

  test("getIamPolicy sends options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const client = new OrchidClient({ fetch });
    await client.getIamPolicy({ resource: "projects/demo", requestedPolicyVersion: 3, key: "api-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("cancelOperation accepts a body and maps to an Empty response", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.cancelOperation({ name: "operations/abc", body: {} });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/operations/abc:cancel");
  });

  test("deleteOperation handles an empty response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteOperation({ name: "operations/abc" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations({ name: "projects/demo" })).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.testIamPermissions({ resource: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ name: "projects/demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and traversal segments", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getOperation({ name: "" })).rejects.toThrow("Missing path parameter");
    await expect(client.getOperation({ name: "projects/../admin" })).rejects.toThrow("Invalid path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ name: "projects/demo" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
    const protoRelative = new OrchidClient({ baseUrl: `${BASE}/v1beta1` });
    expect(() => protoRelative.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_get");
    if (!tool) {
      throw new Error("operations_get tool missing");
    }
    const result = await tool.handler({ name: "operations/abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"operations/abc\",\"done\":true}");
  });

  test("connectivity_tests_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("connectivity_tests_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("connectivity_tests_list", { parent: "projects/demo/locations/global" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("connectivity_tests_create forwards a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("connectivity_tests_create", {
      parent: "projects/demo/locations/global",
      testId: "t1",
      body: { protocol: "TCP" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ protocol: "TCP" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
