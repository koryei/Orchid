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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:acknowledge",
      "POST /v1/{name}:enableResourceMonitoring",
      "PATCH /v1/{name}:mutatePartnerPermissions",
      "POST /v1/{name}:restrictAllowedResources",
      "GET /v1/{parent}/violations",
      "GET /v1/{parent}/workloads",
      "POST /v1/{parent}/workloads",
      "GET /v1/{target}:analyzeWorkloadMove",
    ]);
    expect(new Set(keys).size).toBe(12);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("assuredworkloads."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listWorkloads encodes the parent path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ workloads: [{ name: "w1" }], nextPageToken: "" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listWorkloads({
      parent: "organizations/123/locations/us-east1",
      pageSize: 25,
      filter: "labels.env=prod",
    });
    expect(page.workloads?.[0]?.name).toBe("w1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://assuredworkloads.googleapis.com");
    expect(url.pathname).toBe("/v1/organizations/123/locations/us-east1/workloads");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("labels.env=prod");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getViolation resolves the {name} template and forwards auth credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "v1", state: "UNRESOLVED" }));
    const client = createClient({ fetch, accessToken: "token-abc", apiKey: "key-xyz" });
    const violation = await client.getViolation({
      name: "organizations/1/locations/us/workloads/2/violations/3",
      prettyPrint: false,
      xgafv: "2",
    });
    expect(violation.state).toBe("UNRESOLVED");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/organizations/1/locations/us/workloads/2/violations/3");
    expect(url.searchParams.get("access_token")).toBe("token-abc");
    expect(url.searchParams.get("key")).toBe("key-xyz");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("patchWorkload sends a JSON body with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "w1", displayName: "renamed" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.patchWorkload({
      name: "organizations/1/locations/us/workloads/2",
      updateMask: "display_name",
      body: { displayName: "renamed" },
    });
    expect(updated.displayName).toBe("renamed");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("display_name");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("acknowledgeViolation posts the body and returns the acknowledgement response", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.acknowledgeViolation({
      name: "organizations/1/locations/us/workloads/2/violations/3",
      body: { comment: "business justification", acknowledgeType: "SINGLE_VIOLATION" },
    });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      comment: "business justification",
      acknowledgeType: "SINGLE_VIOLATION",
    });
  });

  test("deleteWorkload issues a DELETE and accepts an empty response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteWorkload({ name: "organizations/1/locations/us/workloads/2", etag: "abc" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("etag")).toBe("abc");
  });

  test("analyzeWorkloadMove repeats assetTypes as a form-exploded array", async () => {
    const { fetch, calls } = mockFetch(() => json({ assetMoveAnalyses: [] }));
    const client = new OrchidClient({ fetch });
    await client.analyzeWorkloadMove({
      target: "organizations/1/locations/us/workloads/9",
      assetTypes: ["compute.googleapis.com/Instance", "storage.googleapis.com/Bucket"],
      project: "projects/my-project",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/organizations/1/locations/us/workloads/9:analyzeWorkloadMove");
    expect(url.searchParams.getAll("assetTypes")).toEqual([
      "compute.googleapis.com/Instance",
      "storage.googleapis.com/Bucket",
    ]);
    expect(url.searchParams.get("project")).toBe("projects/my-project");
  });

  test("listViolations maps interval fields onto dotted query names", async () => {
    const { fetch, calls } = mockFetch(() => json({ violations: [] }));
    const client = new OrchidClient({ fetch });
    await client.listViolations({
      parent: "organizations/1/locations/us/workloads/-",
      intervalStartTime: "2024-01-01T00:00:00Z",
      intervalEndTime: "2024-02-01T00:00:00Z",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/organizations/1/locations/us/workloads/-/violations");
    expect(url.searchParams.get("interval.startTime")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("interval.endTime")).toBe("2024-02-01T00:00:00Z");
  });

  test("createWorkload returns the long-running operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = new OrchidClient({ fetch });
    const op = await client.createWorkload({
      parent: "organizations/1/locations/us",
      externalId: "billing-key",
      body: { displayName: "My Workload", complianceRegime: "HIPAA" },
    });
    expect(op.name).toBe("operations/op-1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("externalId")).toBe("billing-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations({ name: "organizations/1/locations/us" })).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listWorkloads({ parent: "organizations/1/locations/us" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.enableResourceMonitoring({ name: "organizations/1/locations/us/workloads/2" })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations({ name: "organizations/1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listWorkloads({ parent: "organizations/1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: "a" })).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/v1/{name}")).toThrow("Missing path parameter: name");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listOperations({ name: "organizations/1" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("restrictAllowedResources and mutatePartnerPermissions reach their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.restrictAllowedResources({
      name: "organizations/1/locations/us/workloads/2",
      body: { restrictionType: "ALLOW_COMPLIANT_RESOURCES" },
    });
    await client.mutatePartnerPermissions({
      name: "organizations/1/locations/us/workloads/2",
      body: { updateMask: "partner_permissions.data_logs_viewer" },
    });
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/organizations/1/locations/us/workloads/2:restrictAllowedResources"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1/organizations/1/locations/us/workloads/2:mutatePartnerPermissions"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_workloads handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ workloads: [{ name: "w1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_workloads");
    if (!tool) {
      throw new Error("list_workloads tool missing");
    }
    const result = await tool.handler({ parent: "organizations/1/locations/us" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ workloads: [{ name: "w1" }] });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "permission denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("patch_workload", { name: "", body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_violation", { name: "organizations/1/locations/us/workloads/2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and every tool is listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
