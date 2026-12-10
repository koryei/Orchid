import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const BASE = "https://ids.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Cloud IDS v1 spec", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/{name}",
      "DELETE /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/locations",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "GET /v1/{parent}/endpoints",
      "POST /v1/{parent}/endpoints",
      "GET /v1/{resource}:getIamPolicy",
      "POST /v1/{resource}:setIamPolicy",
      "POST /v1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("ids."))).toBe(true);
  });
});

describe("OrchidClient operations", () => {
  test("getOperation performs GET /v1/{name} with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: true }));
    const client = new OrchidClient({ fetch });
    const operation = await client.getOperation({
      name: "projects/demo/locations/global/operations/1",
      fields: "name,done",
      prettyPrint: true,
    });
    expect(operation.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/operations/1");
    expect(url.searchParams.get("fields")).toBe("name,done");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteOperation performs DELETE /v1/{name} with a request id", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteOperation({
      name: "projects/demo/locations/global/operations/2",
      requestId: "8ce0d5c1-0d3f-4d4a-9d3f-1f7b0c7a1234",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/operations/2");
    expect(url.searchParams.get("requestId")).toBe("8ce0d5c1-0d3f-4d4a-9d3f-1f7b0c7a1234");
  });

  test("patchEndpoint performs PATCH /v1/{name} with a JSON body and field mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/3", done: false }));
    const client = new OrchidClient({ fetch });
    await client.patchEndpoint({
      name: "projects/demo/locations/global/endpoints/ep-1",
      updateMask: "description,trafficLogs",
      body: { description: "updated", trafficLogs: true, severity: "HIGH" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/endpoints/ep-1");
    expect(url.searchParams.get("updateMask")).toBe("description,trafficLogs");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      description: "updated",
      trafficLogs: true,
      severity: "HIGH",
    });
  });

  test("listLocations performs GET /v1/{name}/locations with pagination", async () => {
    const payload = { locations: [{ name: "projects/demo/locations/global", locationId: "global" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listLocations({
      name: "projects/demo",
      filter: "displayName=tokyo",
      pageSize: 5,
      pageToken: "next",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/demo/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("next");
  });

  test("listOperations performs GET /v1/{name}/operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: "operations/9" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations({
      name: "projects/demo/locations/global",
      filter: "done:true",
    });
    expect(result.operations?.[0]?.name).toBe("operations/9");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/locations/global/operations");
  });

  test("cancelOperation performs POST /v1/{name}:cancel with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation({
      name: "projects/demo/locations/global/operations/4",
      body: {},
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/operations/4:cancel");
    expect(calls[0]?.body).toBe("{}");
  });

  test("listEndpoints performs GET /v1/{parent}/endpoints with ordering", async () => {
    const payload = { endpoints: [{ name: "endpoints/ep-1", severity: "MEDIUM" }], nextPageToken: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listEndpoints({
      parent: "projects/demo/locations/global",
      orderBy: "name",
      pageSize: 10,
    });
    expect(result.endpoints).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/endpoints");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("createEndpoint performs POST /v1/{parent}/endpoints with endpointId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/5", done: false }));
    const client = new OrchidClient({ fetch });
    await client.createEndpoint({
      parent: "projects/demo/locations/global",
      endpointId: "ep-2",
      requestId: "req-1",
      body: { network: "projects/demo/global/networks/default", severity: "LOW" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/endpoints");
    expect(url.searchParams.get("endpointId")).toBe("ep-2");
    expect(url.searchParams.get("requestId")).toBe("req-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      network: "projects/demo/global/networks/default",
      severity: "LOW",
    });
  });

  test("getIamPolicy performs GET /v1/{resource}:getIamPolicy", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy({
      resource: "projects/demo/locations/global/endpoints/ep-1",
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/demo/locations/global/endpoints/ep-1:getIamPolicy");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("setIamPolicy performs POST /v1/{resource}:setIamPolicy with the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "abc" }));
    const client = new OrchidClient({ fetch });
    await client.setIamPolicy({
      resource: "projects/demo/locations/global/endpoints/ep-1",
      body: {
        policy: {
          version: 3,
          bindings: [{ role: "roles/ids.viewer", members: ["user:a@example.com"] }],
        },
        updateMask: "bindings",
      },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/demo/locations/global/endpoints/ep-1:setIamPolicy"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/ids.viewer", members: ["user:a@example.com"] }] },
      updateMask: "bindings",
    });
  });

  test("testIamPermissions performs POST /v1/{resource}:testIamPermissions", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["ids.endpoints.get"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.testIamPermissions({
      resource: "projects/demo/locations/global/endpoints/ep-1",
      body: { permissions: ["ids.endpoints.get"] },
    });
    expect(result.permissions).toEqual(["ids.endpoints.get"]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/demo/locations/global/endpoints/ep-1:testIamPermissions"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["ids.endpoints.get"] });
  });

  test("createClient sends the bearer token and applies the default API key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, bearerToken: "token-1", apiKey: "key-1", baseUrl: `${BASE}/` });
    await client.getOperation({ name: "projects/demo/locations/global/operations/6" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("key-1");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "operations/7" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const operation = await client.getOperation({ name: "projects/demo/locations/global/operations/7" });
    expect(operation.name).toBe("operations/7");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listLocations({ name: "projects/demo" })
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation({ name: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation({ name: "projects/demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts through AbortController", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOperation({ name: "projects/demo" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects path traversal segments in resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation({ name: "projects/demo/../secret" })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.getOperation({ name: "projects/demo" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("rejects non-HTTP base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/projects")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "global" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ids_list_locations");
    if (!tool) {
      throw new Error("ids_list_locations tool missing");
    }
    const result = await tool.handler({ name: "projects/demo", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ locations: [{ locationId: "global" }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/locations");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("create_endpoint handler forwards the body and query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/8" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ids_create_endpoint", {
      parent: "projects/demo/locations/global",
      endpointId: "ep-3",
      body: { severity: "CRITICAL", trafficLogs: false },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("endpointId")).toBe("ep-3");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ severity: "CRITICAL", trafficLogs: false });
  });

  test("set_iam_policy handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ids_set_iam_policy", { resource: "", policy: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ids_set_iam_policy", {
      resource: "projects/demo/locations/global/endpoints/ep-1",
      policy: { version: 3 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ policy: { version: 3 } });
  });

  test("test_iam_permissions handler returns permission results", async () => {
    const { fetch } = mockFetch(() => json({ permissions: ["ids.endpoints.list"] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("ids_test_iam_permissions", {
      resource: "projects/demo/locations/global/endpoints/ep-1",
      permissions: ["ids.endpoints.list"],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ permissions: ["ids.endpoints.list"] });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-ids-v1-openapi");
  });
});
