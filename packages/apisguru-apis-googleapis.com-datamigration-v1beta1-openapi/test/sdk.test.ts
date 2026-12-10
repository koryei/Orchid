import { describe, expect, test } from "bun:test";
import { DataMigrationApiError, DataMigrationClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): DataMigrationClient {
  return new DataMigrationClient({
    baseUrl: "https://datamigration.googleapis.com/",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("DataMigrationClient", () => {
  test("listMigrationJobs issues an authenticated GET with pagination query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { migrationJobs: [{ name: "job-1" }] }));
    const client = makeClient(fetch);
    const result = await client.listMigrationJobs("projects/p/locations/us-central1", { pageSize: 25, orderBy: "name" });
    expect(result).toEqual({ migrationJobs: [{ name: "job-1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://datamigration.googleapis.com/v1beta1/projects/p/locations/us-central1/migrationJobs?pageSize=25&orderBy=name"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createMigrationJob sends a JSON body and query identifiers", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-1", done: false }));
    const client = makeClient(fetch);
    const operation = await client.createMigrationJob(
      "projects/p/locations/us-central1",
      { displayName: "job", source: "src", destination: "dst", type: "CONTINUOUS" },
      { migrationJobId: "job-1", requestId: "req-1" }
    );
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.url).toContain("migrationJobId=job-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      displayName: "job",
      source: "src",
      destination: "dst",
      type: "CONTINUOUS",
    });
  });

  test("generateSshScript interpolates the custom-verb path and returns the script", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { script: "ssh -L 3306:localhost:3306" }));
    const client = makeClient(fetch);
    const result = await client.generateSshScript("projects/p/locations/l/migrationJobs/j", { vm: "bastion", vmPort: 22 });
    expect(result.script).toBe("ssh -L 3306:localhost:3306");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://datamigration.googleapis.com/v1beta1/projects/p/locations/l/migrationJobs/j:generateSshScript"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ vm: "bastion", vmPort: 22 });
  });

  test("deleteOperation forwards force and requestId query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const empty = await client.deleteOperation("projects/p/locations/l/operations/op-1", {
      force: true,
      requestId: "req-9",
    });
    expect(empty).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://datamigration.googleapis.com/v1beta1/projects/p/locations/l/operations/op-1?force=true&requestId=req-9"
    );
  });

  test("getIamPolicy passes the requested policy version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [] }));
    const client = makeClient(fetch);
    const policy = await client.getIamPolicy("projects/p/locations/l/migrationJobs/j", {
      "options.requestedPolicyVersion": 3,
    });
    expect(policy.version).toBe(3);
    expect(calls[0]?.url).toContain("options.requestedPolicyVersion=3");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { locations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listLocations("projects/p");
    expect(result).toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DataMigrationApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Migration job not found" } }));
    const client = makeClient(fetch);
    const err = await client.getOperation("projects/p/locations/l/operations/missing").catch((e: unknown) => e);
    expect(err instanceof DataMigrationApiError).toBe(true);
    const apiError = err as DataMigrationApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Migration job not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new DataMigrationClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getOperation("projects/p/locations/l/operations/1");
    await client.getOperation("projects/p/locations/l/operations/2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://datamigration.googleapis.com/",
      "/v1beta1/{parent}/migrationJobs",
      { parent: "projects/p/locations/us central1" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://datamigration.googleapis.com/v1beta1/projects/p/locations/us%20central1/migrationJobs?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://datamigration.googleapis.com/", "/v1beta1/{name}", { name: "projects/../../secrets" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/{name}", { name: "x" })).toThrow();
  });

  test("rejects header injection through path values", () => {
    expect(() => buildUrl("https://datamigration.googleapis.com/", "/v1beta1/{name}", { name: "a\r\nX-Injected: 1" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://datamigration.googleapis.com/", "/v1beta1/{name}", {})).toThrow(
      "Missing required path parameter: name"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_connection_profiles handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { connectionProfiles: [{ name: "cp-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_connection_profiles", { parent: "projects/p/locations/l" }, client);
    expect(result).toEqual({ connectionProfiles: [{ name: "cp-1" }] });
    expect(calls[0]?.url).toBe("https://datamigration.googleapis.com/v1beta1/projects/p/locations/l/connectionProfiles");
  });

  test("create_connection_profile validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-2", done: false }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_connection_profile",
      {
        parent: "projects/p/locations/l",
        connectionProfileId: "cp-1",
        body: { displayName: "source", provider: "CLOUDSQL", mysql: { host: "10.0.0.1", port: 3306, username: "root" } },
      },
      client
    );
    expect(result).toEqual({ name: "operations/op-2", done: false });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("connectionProfileId=cp-1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      displayName: "source",
      provider: "CLOUDSQL",
      mysql: { host: "10.0.0.1", port: 3306, username: "root" },
    });
  });

  test("promote_migration_job posts to the custom verb path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/op-3", done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool("promote_migration_job", { name: "projects/p/locations/l/migrationJobs/j" }, client);
    expect(result).toEqual({ name: "operations/op-3", done: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://datamigration.googleapis.com/v1beta1/projects/p/locations/l/migrationJobs/j:promote"
    );
  });

  test("set_iam_policy forwards the policy document", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { version: 3, bindings: [{ role: "roles/viewer" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "set_iam_policy",
      {
        resource: "projects/p/locations/l/migrationJobs/j",
        body: { policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }], version: 3 } },
      },
      client
    );
    expect(result).toEqual({ version: 3, bindings: [{ role: "roles/viewer" }] });
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      policy: { bindings: [{ role: "roles/viewer", members: ["user:a@example.com"] }], version: 3 },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "a\r\nb" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p/locations/l/operations/1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1beta1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
