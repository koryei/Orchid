import { describe, expect, it } from "bun:test";
import {
  ApiError,
  CloudIdentityClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

/** Stateful mock HTTP transport recording every request it serves. */
function createMockFetch(responses: MockResponse[]): {
  fetch: FetchLike;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const method = init?.method ?? "GET";
    requests.push({
      url,
      method,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const spec = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(spec.body ?? "", {
      status: spec.status ?? 200,
      headers: { "Content-Type": "application/json", ...(spec.headers ?? {}) },
    });
  };
  return { fetch, requests };
}

describe("SDK_ENDPOINTS", () => {
  it("covers 35 unique OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(35);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(35);
    expect(keys.has("GET /v1beta1/devices")).toBe(true);
    expect(keys.has("DELETE /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}:lookup")).toBe(true);
  });
});

describe("CloudIdentityClient", () => {
  it("builds same-origin URLs with path and query parameters", () => {
    const client = new CloudIdentityClient();
    const url = client.buildUrl(
      "/v1beta1/{parent}/memberships:lookup",
      { parent: "groups/123" },
      { "memberKey.id": "a@b.com", pageSize: 5, filter: undefined }
    );
    expect(url.origin).toBe("https://cloudidentity.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/groups/123/memberships:lookup");
    expect(url.searchParams.get("memberKey.id")).toBe("a@b.com");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.has("filter")).toBe(false);
  });

  it("rejects path traversal in path parameters", () => {
    const client = new CloudIdentityClient();
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "groups/../../etc" })).toThrow();
    expect(() => client.buildUrl("/v1beta1/{name}", { name: "groups/%2e%2e" })).toThrow();
    expect(() => client.buildUrl("/v1beta1/{name}", {})).toThrow();
  });

  it("sends an authenticated GET request and parses the JSON response", async () => {
    const mock = createMockFetch([
      { body: JSON.stringify({ groups: [{ name: "groups/1" }], nextPageToken: "" }) },
    ]);
    const client = new CloudIdentityClient({
      fetch: mock.fetch,
      getAccessToken: () => "test-token",
      headers: { "X-Goog-Api-Client": "orchid" },
    });
    const result = await client.groupsList({ parent: "customers/C046psxkn", pageSize: 10 });
    expect(result.groups?.length).toBe(1);
    expect(mock.requests.length).toBe(1);
    const request = mock.requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.url.pathname).toBe("/v1beta1/groups");
    expect(request?.url.searchParams.get("parent")).toBe("customers/C046psxkn");
    expect(request?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(request?.headers.get("X-Goog-Api-Client")).toBe("orchid");
  });

  it("serialises JSON bodies for POST actions", async () => {
    const mock = createMockFetch([{ body: JSON.stringify({ name: "operations/1", done: false }) }]);
    const client = new CloudIdentityClient({ fetch: mock.fetch });
    const operation = await client.deviceUsersApprove(
      { name: "devices/1/deviceUsers/2" },
      { customer: "customers/my_customer" }
    );
    expect(operation.name).toBe("operations/1");
    const request = mock.requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.url.pathname).toBe("/v1beta1/devices/1/deviceUsers/2:approve");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ customer: "customers/my_customer" });
  });

  it("retries 429 responses honouring Retry-After, then succeeds", async () => {
    const mock = createMockFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ error: "rate" }) },
      { status: 503, body: JSON.stringify({ error: "unavailable" }) },
      { body: JSON.stringify({ devices: [], nextPageToken: "" }) },
    ]);
    const client = new CloudIdentityClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.devicesList({ customer: "customers/my_customer" });
    expect(result.devices).toEqual([]);
    expect(mock.requests.length).toBe(3);
  });

  it("throws ApiError with status and body on non-retryable failures", async () => {
    const mock = createMockFetch([
      { status: 403, body: JSON.stringify({ error: { code: 403, message: "forbidden" } }) },
    ]);
    const client = new CloudIdentityClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.inboundSsoAssignmentsGet({ name: "inboundSsoAssignments/1" })).rejects.toBeInstanceOf(
      ApiError
    );
    try {
      await client.inboundSsoAssignmentsGet({ name: "inboundSsoAssignments/1" });
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(403);
    }
  });

  it("aborts the request when the caller signal fires", async () => {
    const fetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new CloudIdentityClient({ fetch, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.groupsSearch({ query: "parent == 'customers/C1'" }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP_TOOLS", () => {
  it("exposes one executable tool per SDK endpoint with a Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method.toUpperCase()} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  it("runs a tool handler through the SDK client", async () => {
    const mock = createMockFetch([{ body: JSON.stringify({ hasMembership: true }) }]);
    const client = new CloudIdentityClient({ fetch: mock.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("memberships_check_transitive_membership", {
      parent: "groups/42",
      query: "member_key_id == 'a@b.com'",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ hasMembership: true }));
    expect(mock.requests[0]?.url.pathname).toBe("/v1beta1/groups/42/memberships:checkTransitiveMembership");
    expect(mock.requests[0]?.url.searchParams.get("query")).toBe("member_key_id == 'a@b.com'");
  });

  it("rejects invalid tool input without calling the API", async () => {
    const mock = createMockFetch([{ body: "{}" }]);
    const client = new CloudIdentityClient({ fetch: mock.fetch });
    const server = createMcpServer(client);
    const result = await server.callTool("inbound_sso_assignments_get", { name: "" });
    expect(result.isError).toBe(true);
    expect(mock.requests.length).toBe(0);
  });

  it("reports API failures as error results and unknown tools", async () => {
    const mock = createMockFetch([{ status: 404, body: JSON.stringify({ error: "not found" }) }]);
    const client = new CloudIdentityClient({ fetch: mock.fetch, maxRetries: 0 });
    const server = createMcpServer(client);
    const failed = await server.callTool("device_users_wipe", { name: "devices/1/deviceUsers/2" });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("404");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
  });
});
