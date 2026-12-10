import { describe, expect, it } from "bun:test";
import {
  ApiError,
  CloudResourceManagerClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => { status?: number; body?: unknown; headers?: Record<string, string> }
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input.toString() : typeof input === "string" ? input : input.url;
    const requestInit = init ?? {};
    const headers = new Headers(requestInit.headers);
    const body = typeof requestInit.body === "string" ? requestInit.body : undefined;
    const call: RecordedCall = { url, method: (requestInit.method ?? "GET").toUpperCase(), headers, body };
    calls.push(call);
    const result = responder(call);
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status ?? 200,
      headers: { "Content-Type": "application/json", ...(result.headers ?? {}) },
    });
  };
  return { fetch: fn, calls };
}

describe("SDK endpoint manifest", () => {
  it("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1beta1/projects/{projectId}");
    expect(keys).toContain("POST /v1beta1/{resource}:testIamPermissions");
  });
});

describe("CloudResourceManagerClient", () => {
  it("lists projects with query parameters and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => ({
      body: { projects: [{ projectId: "demo-123", projectNumber: "42" }], nextPageToken: "next" },
    }));
    const client = new CloudResourceManagerClient({ accessToken: "token-value", fetch, apiKey: "api-key" });
    const response = await client.listProjects({ filter: "name:demo", pageSize: 5, alt: "json" });
    expect(response.projects?.[0]?.projectId).toBe("demo-123");
    expect(response.nextPageToken).toBe("next");
    const call = calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v1beta1/projects");
    expect(url.searchParams.get("filter")).toBe("name:demo");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  it("creates and updates a project with JSON bodies", async () => {
    const { fetch, calls } = mockFetch((call) => ({
      body: call.method === "POST" ? { projectId: "created-123" } : { projectId: "updated-123" },
    }));
    const client = new CloudResourceManagerClient({ fetch, baseUrl: "https://cloudresourcemanager.googleapis.com/" });
    const created = await client.createProject({ projectId: "created-123", name: "Created" }, { useLegacyStack: false });
    expect(created.projectId).toBe("created-123");
    const updated = await client.updateProject("updated-123", { name: "Updated" });
    expect(updated.projectId).toBe("updated-123");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ projectId: "created-123", name: "Created" }));
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "https://x/").pathname).toBe("/v1beta1/projects/updated-123");
  });

  it("encodes the projectId path segment and rejects traversal", async () => {
    const { fetch, calls } = mockFetch(() => ({ body: { projectId: "a b" } }));
    const client = new CloudResourceManagerClient({ fetch });
    await client.getProject("a b");
    expect(new URL(calls[0]?.url ?? "https://x/").pathname).toBe("/v1beta1/projects/a%20b");
    expect(() => client.buildUrl("/v1beta1/projects/{projectId}", { projectId: "../../etc" })).toThrow();
    expect(() => client.buildUrl("/v1beta1/projects/{projectId}", {})).toThrow();
  });

  it("returns generic empty payloads for delete and undelete", async () => {
    const { fetch, calls } = mockFetch(() => ({ body: {} }));
    const client = new CloudResourceManagerClient({ fetch });
    const deleted = await client.deleteProject("gone-123");
    expect(deleted).toEqual({});
    await client.undeleteProject("gone-123", {});
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "https://x/").pathname).toBe("/v1beta1/projects/gone-123:undelete");
  });

  it("surfaces ApiError for non-retryable HTTP failures", async () => {
    const { fetch } = mockFetch(() => ({ status: 403, body: { error: { message: "denied" } } }));
    const client = new CloudResourceManagerClient({ fetch, maxRetries: 0 });
    await expect(client.listOrganizations()).rejects.toBeInstanceOf(ApiError);
  });

  it("retries on 429 honoring Retry-After before succeeding", async () => {
    let attempt = 0;
    const { fetch } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return { status: 429, body: { error: "rate limited" }, headers: { "Retry-After": "0" } };
      }
      return { body: { organizations: [{ name: "organizations/1" }] } };
    });
    const client = new CloudResourceManagerClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const response = await client.listOrganizations({ pageSize: 1 });
    expect(attempt).toBe(2);
    expect(response.organizations?.[0]?.name).toBe("organizations/1");
  });
});

describe("MCP tools", () => {
  it("exposes a tool with schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const endpointKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(endpointKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  it("executes the projects_get handler against the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => ({ body: { projectId: "demo-123", lifecycleState: "ACTIVE" } }));
    const server = createMcpServer(new CloudResourceManagerClient({ fetch }));
    const result = await server.callTool("projects_get", { projectId: "demo-123" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("demo-123");
    expect(calls[0]?.method).toBe("GET");
  });

  it("validates input and reports errors without throwing", async () => {
    const { fetch } = mockFetch(() => ({ body: {} }));
    const server = createMcpServer(new CloudResourceManagerClient({ fetch }));
    const invalid = await server.callTool("projects_get", { projectId: "../escape" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  it("lists tools with descriptions and schemas", async () => {
    const { fetch } = mockFetch(() => ({ body: {} }));
    const server = createMcpServer(new CloudResourceManagerClient({ fetch }));
    const listed = server.listTools();
    expect(listed.length).toBe(16);
    expect(listed[0]?.description.length).toBeGreaterThan(0);
    expect(server.name).toContain("cloudresourcemanager");
  });
});
