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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const HOST = "projects/host-proj/locations/us-east1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("DELETE /v1alpha/{name}");
    expect(keys).toContain("PATCH /v1alpha/{name}");
    expect(keys).toContain("GET /v1alpha/{parent}/discoveredWorkloads:findUnregistered");
    expect(keys).toContain("POST /v1alpha/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listApplications hits the templated path with paging query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ applications: [{ name: `${HOST}/applications/a` }] }));
    const client = new OrchidClient({ fetch });
    const page = await client.listApplications(HOST, { pageSize: 5, filter: "state=ACTIVE" });
    expect(page.applications?.[0]?.name).toBe(`${HOST}/applications/a`);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://apphub.googleapis.com");
    expect(url.pathname).toBe(`/v1alpha/${HOST}/applications`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createApplication posts a JSON body and forwards identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch, accessToken: "tok" });
    const op = await client.createApplication(
      HOST,
      { displayName: "demo", scope: { type: "REGIONAL" } },
      { applicationId: "demo-app", requestId: "req-1" }
    );
    expect(op.name).toBe("operations/op-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("applicationId")).toBe("demo-app");
    expect(url.searchParams.get("requestId")).toBe("req-1");
    expect(url.searchParams.get("access_token")).toBe("tok");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "demo", scope: { type: "REGIONAL" } });
  });

  test("patchWorkload uses PATCH with updateMask and a workload body", async () => {
    const name = `${HOST}/applications/a/workloads/w`;
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2" }));
    const client = new OrchidClient({ fetch });
    await client.patchWorkload(name, { displayName: "w2" }, { updateMask: "displayName" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe(`/v1alpha/${name}`);
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "w2" });
  });

  test("cancelOperation posts to the custom verb path", async () => {
    const name = "projects/p/locations/us-east1/operations/op-9";
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.cancelOperation(name);
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`/v1alpha/${name}:cancel`);
  });

  test("getIamPolicy forwards options.requestedPolicyVersion", async () => {
    const resource = `${HOST}/applications/a`;
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy(resource, { "options.requestedPolicyVersion": 3 });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1alpha/${resource}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/p")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError carrying the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices(HOST).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listWorkloads(HOST)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listApplications(HOST)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/p", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and CRLF injection in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "../../etc/passwd" })).toThrow("traversal blocked");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "a\r\nHost: evil" })).toThrow("CRLF");
    expect(() => client.buildUrl("/v1alpha/{name}", {})).toThrow("Missing path parameter");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "projects/p" })).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_locations");
    if (!tool) {
      throw new Error("list_locations tool missing");
    }
    const result = await tool.handler({ name: "projects/p" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ locations: [{ locationId: "us-east1" }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/projects/p/locations");
  });

  test("create_workload validates input and posts the workload body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-3" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_workload", { parent: HOST });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_workload", {
      parent: HOST,
      workloadId: "w1",
      workload: { displayName: "w1" },
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("workloadId")).toBe("w1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "w1" });
  });

  test("get_service_project_attachment reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "nope" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_service_project_attachment", { name: "projects/p/locations/global/x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
