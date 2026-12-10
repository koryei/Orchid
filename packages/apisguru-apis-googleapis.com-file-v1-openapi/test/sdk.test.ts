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

const OP_NAME = "projects/demo/locations/us-central1/operations/op-1";
const PARENT = "projects/demo/locations/us-central1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("GET /v1/{name}/locations");
    expect(keys).toContain("GET /v1/{name}/operations");
    expect(keys).toContain("POST /v1/{name}:cancel");
    expect(keys).toContain("POST /v1/{name}:restore");
    expect(keys).toContain("POST /v1/{name}:revert");
    expect(keys).toContain("GET /v1/{parent}/backups");
    expect(keys).toContain("POST /v1/{parent}/backups");
    expect(keys).toContain("GET /v1/{parent}/instances");
    expect(keys).toContain("POST /v1/{parent}/instances");
    expect(keys).toContain("GET /v1/{parent}/snapshots");
    expect(keys).toContain("POST /v1/{parent}/snapshots");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("file."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLocations builds the templated path and forwards query params", async () => {
    const payload = { locations: [{ name: `${PARENT}/locations/us-central1`, locationId: "us-central1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listLocations(PARENT, { pageSize: 5, includeUnrevealedLocations: true });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://file.googleapis.com");
    expect(url.pathname).toBe(`/v1/${PARENT}/locations`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("includeUnrevealedLocations")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation and deleteOperation hit /v1/{name} with the right verbs", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.has("force") ? json({}) : json({ name: OP_NAME, done: true })
    );
    const client = createClient({ fetch });
    const operation = await client.getOperation(OP_NAME, { fields: "name,done" });
    expect(operation.done).toBe(true);
    await client.deleteOperation(OP_NAME, { force: true });
    expect(calls).toHaveLength(2);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`/v1/${OP_NAME}`);
    expect(first.searchParams.get("fields")).toBe("name,done");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("patchSnapshot sends a JSON body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OP_NAME, done: false }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    await client.patchSnapshot(
      `${PARENT}/instances/inst/snapshots/snap`,
      { description: "updated" },
      { updateMask: "description" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBe(JSON.stringify({ description: "updated" }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("description");
  });

  test("cancelOperation, restoreInstance and revertInstance post their bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OP_NAME, done: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.cancelOperation(OP_NAME, {});
    await client.restoreInstance(`${PARENT}/instances/inst`, { fileShare: "share1", sourceBackup: "backups/b1" });
    await client.revertInstance(`${PARENT}/instances/inst`, { targetSnapshotId: "snap-1" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1/${OP_NAME}:cancel`,
      `/v1/${PARENT}/instances/inst:restore`,
      `/v1/${PARENT}/instances/inst:revert`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ targetSnapshotId: "snap-1" });
  });

  test("resource collection calls encode parents and creation params", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextPageToken: "next" }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.listBackups(PARENT, { pageSize: 2, orderBy: "name desc" });
    await client.createBackup(PARENT, { description: "b" }, { backupId: "backup-1" });
    await client.listInstances(PARENT);
    await client.createInstance(PARENT, { tier: "BASIC_HDD" }, { instanceId: "inst-1" });
    await client.listSnapshots(`${PARENT}/instances/inst`);
    await client.createSnapshot(`${PARENT}/instances/inst`, { description: "s" }, { snapshotId: "snap-1" });
    expect(calls).toHaveLength(6);
    const backupCreate = new URL(calls[1]?.url ?? "");
    expect(backupCreate.pathname).toBe(`/v1/${PARENT}/backups`);
    expect(backupCreate.searchParams.get("backupId")).toBe("backup-1");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("instanceId")).toBe("inst-1");
    expect(new URL(calls[5]?.url ?? "").searchParams.get("snapshotId")).toBe("snap-1");
    const listBackupUrl = new URL(calls[0]?.url ?? "");
    expect(listBackupUrl.searchParams.get("orderBy")).toBe("name desc");
    expect(listBackupUrl.searchParams.get("pageSize")).toBe("2");
  });

  test("listOperations forwards the standard list filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: OP_NAME }] }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.listOperations(PARENT, { filter: "done=true", pageToken: "t1" });
    expect(result.operations).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${PARENT}/operations`);
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations(PARENT)).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listInstances(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation(OP_NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSnapshots(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBackups(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.getOperation("projects/../secrets")).toThrow("Unsafe path parameter");
    expect(() => client.getOperation("")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("encodes path segments while preserving resource separators", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await client.getOperation("projects/my project/locations/us east1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/my%20project/locations/us%20east1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(14);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ locations: [{ locationId: "us-central1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_locations");
    if (!tool) {
      throw new Error("list_locations tool missing");
    }
    const result = await tool.handler({ name: PARENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"locations":[{"locationId":"us-central1"}]}');
  });

  test("create_snapshot handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_snapshot", { parent: PARENT, body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_snapshot", {
      parent: PARENT,
      snapshotId: "snap-1",
      body: { description: "s" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("cancel_operation handler posts to the cancel path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("cancel_operation", { name: OP_NAME });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${OP_NAME}:cancel`);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
    expect(server.tools).toHaveLength(14);
    expect(server.name).toBe("apisguru-apis-googleapis.com-file-v1-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
