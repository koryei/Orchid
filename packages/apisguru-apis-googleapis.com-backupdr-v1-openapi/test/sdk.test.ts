import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  encodePathSegment,
  type FetchLike,
} from "../src/index";

interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockReply {
  readonly status: number;
  readonly body: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(replies: readonly MockReply[]): { fetch: FetchLike; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const requestInit = init ?? {};
    calls.push({
      url,
      method: requestInit.method ?? "GET",
      headers: new Headers(requestInit.headers),
      body: typeof requestInit.body === "string" ? requestInit.body : undefined,
    });
    const reply = replies[Math.min(index, replies.length - 1)];
    index += 1;
    if (!reply) {
      throw new Error("no mock reply configured");
    }
    return new Response(reply.body, { status: reply.status, headers: reply.headers ?? {} });
  };
  return { fetch, calls };
}

const BASE = "https://backupdr.googleapis.com";
const SERVER = "projects/p1/locations/us-central1/managementServers/ms1";

describe("SDK_ENDPOINTS parity with the OpenAPI document", () => {
  it("exposes all 10 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(keys).toContain("GET /v1/{parent}/managementServers");
    expect(keys).toContain("POST /v1/{parent}/managementServers");
    expect(keys).toContain("GET /v1/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
  });
});

describe("OrchidClient", () => {
  it("GET /v1/{name} fetches an operation with the bearer token", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ name: "operations/op1", done: true }) }]);
    const client = new OrchidClient({ accessToken: "token-123", fetch: mock.fetch });

    const operation = await client.getOperation({ name: "projects/p1/operations/op1" });

    expect(operation.name).toBe("operations/op1");
    expect(operation.done).toBe(true);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url.href).toBe(`${BASE}/v1/projects/p1/operations/op1`);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(mock.calls[0]?.url.searchParams.get("name")).toBeNull();
  });

  it("GET /v1/{parent}/managementServers forwards filter, orderBy and page params", async () => {
    const mock = mockFetch([
      {
        status: 200,
        body: JSON.stringify({ managementServers: [{ name: SERVER }], nextPageToken: "next" }),
      },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseUrl: BASE });

    const page = await client.listManagementServers({
      parent: "projects/p1/locations/us-central1",
      filter: "state=READY",
      orderBy: "name",
      pageSize: 5,
      pageToken: "cursor",
    });

    expect(page.managementServers?.length).toBe(1);
    expect(page.nextPageToken).toBe("next");
    const url = mock.calls[0]?.url;
    expect(url?.pathname).toBe("/v1/projects/p1/locations/us-central1/managementServers");
    expect(url?.searchParams.get("filter")).toBe("state=READY");
    expect(url?.searchParams.get("orderBy")).toBe("name");
    expect(url?.searchParams.get("pageSize")).toBe("5");
    expect(url?.searchParams.get("pageToken")).toBe("cursor");
    expect(url?.searchParams.get("parent")).toBeNull();
  });

  it("POST /v1/{parent}/managementServers sends the JSON body", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ name: "operations/create1" }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });

    const operation = await client.createManagementServer(
      { parent: "projects/p1/locations/us-central1", managementServerId: "ms-new" },
      { description: "primary", type: "BACKUP_RESTORE" }
    );

    expect(operation.name).toBe("operations/create1");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url.searchParams.get("managementServerId")).toBe("ms-new");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      description: "primary",
      type: "BACKUP_RESTORE",
    });
  });

  it("GET /v1/{resource}:getIamPolicy forwards requestedPolicyVersion", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ version: 3, etag: "abc" }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });

    const policy = await client.getIamPolicy({
      resource: SERVER,
      "options.requestedPolicyVersion": 3,
    });

    expect(policy.version).toBe(3);
    const url = mock.calls[0]?.url;
    expect(url?.pathname).toBe(`/v1/${SERVER}:getIamPolicy`);
    expect(url?.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  it("POST /v1/{resource}:setIamPolicy returns the applied policy", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ version: 1, etag: "xyz" }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });

    const policy = await client.setIamPolicy(
      { resource: SERVER },
      { policy: { version: 1, bindings: [{ role: "roles/viewer" }] } }
    );

    expect(policy.etag).toBe("xyz");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").policy.version).toBe(1);
  });

  it("POST /v1/{resource}:testIamPermissions returns granted permissions", async () => {
    const mock = mockFetch([
      { status: 200, body: JSON.stringify({ permissions: ["backupdr.managementServers.get"] }) },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch });

    const result = await client.testIamPermissions(
      { resource: SERVER },
      { permissions: ["backupdr.managementServers.get"] }
    );

    expect(result.permissions).toEqual(["backupdr.managementServers.get"]);
    expect(mock.calls[0]?.url.pathname).toBe(`/v1/${SERVER}:testIamPermissions`);
  });

  it("POST /v1/{name}:cancel posts the cancel request body", async () => {
    const mock = mockFetch([{ status: 200, body: "" }]);
    const client = new OrchidClient({ fetch: mock.fetch });

    const empty = await client.cancelOperation({ name: "projects/p1/operations/op1" }, {});

    expect(empty).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url.pathname).toBe("/v1/projects/p1/operations/op1:cancel");
    expect(mock.calls[0]?.body).toBe("{}");
  });

  it("DELETE /v1/{name} deletes an operation", async () => {
    const mock = mockFetch([{ status: 200, body: "{}" }]);
    const client = new OrchidClient({ fetch: mock.fetch });

    await client.deleteOperation({ name: "projects/p1/operations/op1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url.pathname).toBe("/v1/projects/p1/operations/op1");
  });

  it("GET /v1/{name}/locations and /operations list resources", async () => {
    const mock = mockFetch([
      { status: 200, body: JSON.stringify({ locations: [{ locationId: "us-central1" }] }) },
      { status: 200, body: JSON.stringify({ operations: [{ name: "operations/op1" }] }) },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch });

    const locations = await client.listLocations({ name: "projects/p1", pageSize: 10 });
    const operations = await client.listOperations({
      name: "projects/p1/locations/us-central1",
      filter: "done=true",
    });

    expect(locations.locations?.[0]?.locationId).toBe("us-central1");
    expect(operations.operations?.[0]?.name).toBe("operations/op1");
    expect(mock.calls[0]?.url.pathname).toBe("/v1/projects/p1/locations");
    expect(mock.calls[1]?.url.pathname).toBe("/v1/projects/p1/locations/us-central1/operations");
    expect(mock.calls[1]?.url.searchParams.get("filter")).toBe("done=true");
  });

  it("retries 429 responses honouring Retry-After before succeeding", async () => {
    const mock = mockFetch([
      { status: 429, body: "slow down", headers: { "Retry-After": "0" } },
      { status: 200, body: JSON.stringify({ name: "operations/op1" }) },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });

    const operation = await client.getOperation({ name: "projects/p1/operations/op1" });

    expect(operation.name).toBe("operations/op1");
    expect(mock.calls.length).toBe(2);
  });

  it("throws ApiError with the HTTP status on a non-retryable failure", async () => {
    const mock = mockFetch([{ status: 404, body: JSON.stringify({ error: { message: "missing" } }) }]);
    const client = new OrchidClient({ fetch: mock.fetch });

    let caught: unknown = null;
    try {
      await client.getOperation({ name: "projects/p1/operations/none" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  it("keeps every request same-origin and rejects path traversal (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: BASE });

    const url = client.buildUrl("https://evil.example.com/steal");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/https://evil.example.com/steal");

    expect(() => new OrchidClient({ baseUrl: "file:///etc" }).buildUrl("/v1/x")).toThrow(/Unsupported protocol/);
    expect(() => encodePathSegment("../../secrets")).toThrow(/traversal/);
    expect(() => encodePathSegment("")).toThrow(/empty/);
  });

  it("rejects CRLF injection in headers", async () => {
    const mock = mockFetch([{ status: 200, body: "{}" }]);
    const client = new OrchidClient({ fetch: mock.fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });

    await expect(client.getOperation({ name: "projects/p1/operations/op1" })).rejects.toThrow(/CRLF/);
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP server", () => {
  it("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });

  it("rejects unknown input fields through strict schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_operation");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ name: "projects/p1/operations/op1", bogus: true });
    expect(parsed?.success).toBe(false);
  });

  it("get_operation handler calls the SDK and returns text content", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ name: "operations/op1", done: false }) }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));

    const result = await server.callTool("get_operation", { name: "projects/p1/operations/op1" });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("operations/op1");
    expect(mock.calls[0]?.url.pathname).toBe("/v1/projects/p1/operations/op1");
  });

  it("list_management_servers handler forwards parameters to the SDK", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ managementServers: [] }) }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));

    const result = await server.callTool("list_management_servers", {
      parent: "projects/p1/locations/us-central1",
      pageSize: 2,
    });

    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.url.searchParams.get("pageSize")).toBe("2");
  });

  it("set_iam_policy handler posts the policy body", async () => {
    const mock = mockFetch([{ status: 200, body: JSON.stringify({ version: 1 }) }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));

    const result = await server.callTool("set_iam_policy", {
      resource: SERVER,
      body: { policy: { version: 1 } },
    });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").policy.version).toBe(1);
  });

  it("returns an error result for invalid input and unknown tools", async () => {
    const mock = mockFetch([{ status: 200, body: "{}" }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));

    const invalid = await server.callTool("get_operation", { name: "" });
    const unknown = await server.callTool("nope", {});

    expect(invalid.isError).toBe(true);
    expect(unknown.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });

  it("returns an error result when the API responds with a failure", async () => {
    const mock = mockFetch([{ status: 500, body: JSON.stringify({ error: "boom" }) }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 0 }));

    const result = await server.callTool("get_operation", { name: "projects/p1/operations/op1" });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });
});
