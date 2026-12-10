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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1alpha/{name}",
      "GET /v1alpha/{name}",
      "PATCH /v1alpha/{name}",
      "POST /v1alpha/{name}:cancel",
      "GET /v1alpha/{name}:listRevisions",
      "GET /v1alpha/{parent}/instanceOSPoliciesCompliances",
      "GET /v1alpha/{parent}/inventories",
      "GET /v1alpha/{parent}/osPolicyAssignments",
      "POST /v1alpha/{parent}/osPolicyAssignments",
      "GET /v1alpha/{parent}/reports",
      "GET /v1alpha/{parent}/vulnerabilityReports",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation expands the name path and forwards the view", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: true }));
    const client = new OrchidClient({ fetch });
    const op = await client.getOperation({ name: "projects/p/locations/l/operations/abc", view: "FULL" });
    expect(op.name).toBe("operations/abc");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://osconfig.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/l/operations/abc");
    expect(url.searchParams.get("view")).toBe("FULL");
  });

  test("deleteOSPolicyAssignment uses DELETE and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/del" }));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "api-key" });
    const result = await client.deleteOSPolicyAssignment({
      name: "projects/p/locations/l/osPolicyAssignments/a",
    });
    expect(result.name).toBe("operations/del");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/l/osPolicyAssignments/a");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("patchOSPolicyAssignment serialises the JSON body and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/patch" }));
    const client = new OrchidClient({ fetch });
    await client.patchOSPolicyAssignment({
      name: "projects/p/locations/l/osPolicyAssignments/a",
      updateMask: "description",
      body: { description: "updated", osPolicies: [] },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "updated", osPolicies: [] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("description");
  });

  test("cancelOperation posts to the :cancel suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation({ name: "projects/p/locations/l/operations/abc", body: {} });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1alpha/projects/p/locations/l/operations/abc:cancel"
    );
  });

  test("listInventories forwards filter, paging and view parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ inventories: [{ name: "projects/p/locations/l/instances/i/inventory" }], nextPageToken: "n" })
    );
    const client = new OrchidClient({ fetch });
    const res = await client.listInventories({
      parent: "projects/p/locations/l/instances/-",
      filter: "osInfo.hostname = 'vm'",
      pageSize: 10,
      pageToken: "tok",
      view: "BASIC",
    });
    expect(res.inventories?.[0]?.name).toBe("projects/p/locations/l/instances/i/inventory");
    expect(res.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/l/instances/-/inventories");
    expect(url.searchParams.get("filter")).toBe("osInfo.hostname = 'vm'");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("view")).toBe("BASIC");
  });

  test("createOSPolicyAssignment posts the assignment id and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create" }));
    const client = new OrchidClient({ fetch });
    await client.createOSPolicyAssignment({
      parent: "projects/p/locations/l",
      osPolicyAssignmentId: "assignment-1",
      body: { description: "new" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "new" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/p/locations/l/osPolicyAssignments");
    expect(url.searchParams.get("osPolicyAssignmentId")).toBe("assignment-1");
  });

  test("rejects path traversal inside resource names", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getOperation({ name: "projects/p/locations/l/../../evil" })).toThrow(
      "Invalid path segment"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOSPolicyAssignments({ parent: "projects/p/locations/l" })).resolves.toEqual({
      done: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listVulnerabilityReports({ parent: "projects/p/locations/l" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listOSPolicyAssignmentReports({ parent: "projects/p/locations/l" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listInstanceOSPoliciesCompliances({ parent: "projects/p/locations/l" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listInstanceOSPoliciesCompliances({ parent: "projects/p/locations/l" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha/name")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("inventories_list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ inventories: [{ name: "inv-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "inventories_list");
    if (!tool) {
      throw new Error("inventories_list tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l/instances/-" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"inventories\":[{\"name\":\"inv-1\"}]}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("operations_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("operations_get", { name: "projects/p/locations/l/operations/a" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
