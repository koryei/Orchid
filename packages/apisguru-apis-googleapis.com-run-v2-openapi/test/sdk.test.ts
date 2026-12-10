import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("DELETE /v2/{name}");
    expect(keys).toContain("GET /v2/{name}");
    expect(keys).toContain("PATCH /v2/{name}");
    expect(keys).toContain("GET /v2/{name}/operations");
    expect(keys).toContain("POST /v2/{name}:cancel");
    expect(keys).toContain("POST /v2/{name}:run");
    expect(keys).toContain("POST /v2/{name}:wait");
    expect(keys).toContain("GET /v2/{parent}/executions");
    expect(keys).toContain("GET /v2/{parent}/jobs");
    expect(keys).toContain("POST /v2/{parent}/jobs");
    expect(keys).toContain("GET /v2/{parent}/revisions");
    expect(keys).toContain("GET /v2/{parent}/services");
    expect(keys).toContain("POST /v2/{parent}/services");
    expect(keys).toContain("GET /v2/{parent}/tasks");
    expect(keys).toContain("GET /v2/{resource}:getIamPolicy");
    expect(keys).toContain("POST /v2/{resource}:setIamPolicy");
    expect(keys).toContain("POST /v2/{resource}:testIamPermissions");
    expect(keys).toHaveLength(17);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServices fills the path template and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ name: "svc" }], nextPageToken: "n1" }));
    const client = new OrchidClient({ fetch });
    const response = await client.listServices("projects/p/locations/us-central1", { pageSize: 5, showDeleted: true });
    expect(response.nextPageToken).toBe("n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://run.googleapis.com");
    expect(url.pathname).toBe("/v2/projects/p/locations/us-central1/services");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getRevision encodes multi-segment resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/services/s/revisions/r" }));
    const client = createClient({ fetch });
    const revision = await client.getRevision("projects/p/locations/l/services/s/revisions/r");
    expect(revision.name).toBe("projects/p/locations/l/services/s/revisions/r");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/services/s/revisions/r");
  });

  test("patchService sends a JSON body with the bearer token and query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1", done: false }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc", apiKey: "key-xyz" });
    const operation = await client.patchService(
      "projects/p/locations/l/services/s",
      { template: { containers: [{ image: "nginx" }] } },
      { allowMissing: true }
    );
    expect(operation.name).toBe("operations/op1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ template: { containers: [{ image: "nginx" }] } });
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("key")).toBe("key-xyz");
  });

  test("post endpoints target the action suffix paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op2" }));
    const client = new OrchidClient({ fetch });
    await client.runJob("projects/p/locations/l/jobs/j", { overrides: {} });
    await client.waitOperation("operations/op2", { timeout: "60s" });
    await client.cancelExecution("projects/p/locations/l/jobs/j/executions/e");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/jobs/j:run");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v2/operations/op2:wait");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/jobs/j/executions/e:cancel");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
  });

  test("getIamPolicy maps requestedPolicyVersion to the dotted query name", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy("projects/p/locations/l/services/s", { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/projects/p/locations/l/services/s:getIamPolicy");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ jobs: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listJobs("projects/p/locations/l")).resolves.toEqual({ jobs: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTasks("projects/p/locations/l/jobs/j/executions/e").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteRevision("projects/p/locations/l/services/s/revisions/r")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRevisions("projects/p/locations/l/services/s")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations("projects/p", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and builds same-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/name")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient({ baseUrl: "https://example.test" });
    expect(httpClient.buildUrl("/v2/name").toString()).toBe("https://example.test/v2/name");
    expect(httpClient.buildUrl("/v2/name", { pageSize: 2, skipped: undefined }).search).toBe("?pageSize=2");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    expect(MCP_TOOLS).toHaveLength(17);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ name: "svc-a" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "run_projects_locations_services_list");
    if (!tool) {
      throw new Error("list services tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"services\":[{\"name\":\"svc-a\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknownTool = await server.callTool("run_projects_locations_jobs_get_missing", { name: "a" });
    expect(unknownTool.isError).toBe(true);
    const missingPath = await server.callTool("run_projects_locations_services_revisions_get", {});
    expect(missingPath.isError).toBe(true);
    const failure = await server.callTool("run_projects_locations_services_revisions_get", {
      name: "projects/p/locations/l/services/s/revisions/r",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and every tool is listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
    expect(server.name).toBe("apisguru-apis-googleapis.com-run-v2-openapi");
  });
});
