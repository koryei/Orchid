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

const PARENT = "projects/p1/locations/us-central1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("gkebackup."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBackupPlans renders the parent path and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ backupPlans: [{ name: "projects/p1/locations/l/backupPlans/bp" }] }));
    const client = new OrchidClient({ fetch, apiKey: "api-key" });
    const response = await client.listBackupPlans(PARENT, { pageSize: 5, pageToken: "tok", filter: "name=x" });
    expect(response.backupPlans?.[0]?.name).toBe("projects/p1/locations/l/backupPlans/bp");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://gkebackup.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/p1/locations/us-central1/backupPlans");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("name=x");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBackup posts a JSON body with the backupId query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const operation = await client.createBackup(PARENT, { description: "nightly" }, { backupId: "b1" });
    expect(operation.name).toBe("operations/op-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1/projects/p1/locations/us-central1/backups");
    expect(url.searchParams.get("backupId")).toBe("b1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "nightly" });
  });

  test("path parameters are percent-encoded and custom actions keep their verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["backup.get"] }));
    const client = new OrchidClient({ fetch });
    const resource = "projects/p1/locations/us central1/restorePlans/r1/restores/s1/volumeRestores/v1";
    await client.testIamPermissions(resource, { permissions: ["backup.get"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v1/projects/p1/locations/us%20central1/restorePlans/r1/restores/s1/volumeRestores/v1:testIamPermissions"
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ permissions: ["backup.get"] });
  });

  test("getIamPolicy maps the dotted requestedPolicyVersion query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new OrchidClient({ fetch });
    const policy = await client.getIamPolicy("projects/p1/locations/l/backupPlans/bp", { requestedPolicyVersion: 3 });
    expect(policy.version).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("deleteRestore sends DELETE with etag and force query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteRestore("projects/p1/locations/l/restorePlans/r/restores/s", { etag: "abc", force: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/v1/projects/p1/locations/l/restorePlans/r/restores/s");
    expect(url.searchParams.get("etag")).toBe("abc");
    expect(url.searchParams.get("force")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations(PARENT).catch((err: unknown) => err);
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
    await expect(client.listRestores(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listVolumeBackups(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getVolumeRestore("projects/p/locations/l/restorePlans/r/restores/s/volumeRestores/v", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/anything")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-central1" }], nextPageToken: "" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_locations");
    if (!tool) {
      throw new Error("list_locations tool missing");
    }
    const result = await tool.handler({ name: PARENT, pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ locations: [{ locationId: "us-central1" }], nextPageToken: "" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("create_backup handler validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_backup", { parent: PARENT });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("create_backup", { parent: PARENT, backupId: "b9", backup: { description: "d" } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ name: "operations/op-2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p1/locations/us-central1/backups");
    expect(url.searchParams.get("backupId")).toBe("b9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "d" });
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_iam_policy", { resource: "projects/p1/locations/l/backupPlans/bp" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
