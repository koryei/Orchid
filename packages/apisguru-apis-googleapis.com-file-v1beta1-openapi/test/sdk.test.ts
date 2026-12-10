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

/** Minimal valid input for every MCP tool, keyed by tool name. */
const TOOL_SAMPLES: Record<string, Record<string, unknown>> = {
  operations_delete: { name: "projects/demo/operations/op1" },
  operations_get: { name: "projects/demo/operations/op1" },
  snapshots_patch: { name: "projects/demo/snapshots/s1", updateMask: "description" },
  locations_list: { name: "projects/demo" },
  operations_list: { name: "projects/demo" },
  operations_cancel: { name: "projects/demo/operations/op1", body: {} },
  instances_restore: { name: "projects/demo/instances/i1", body: { fileShare: "vol1" } },
  instances_revert: { name: "projects/demo/instances/i1", body: { targetSnapshotId: "s1" } },
  backups_list: { parent: "projects/demo/locations/us-east1" },
  backups_create: { parent: "projects/demo/locations/us-east1", backupId: "b1" },
  instances_list: { parent: "projects/demo/locations/us-east1" },
  instances_create: { parent: "projects/demo/locations/us-east1", instanceId: "i1" },
  shares_list: { parent: "projects/demo/instances/i1" },
  shares_create: { parent: "projects/demo/instances/i1", shareId: "s1" },
  snapshots_list: { parent: "projects/demo/instances/i1" },
  snapshots_create: { parent: "projects/demo/instances/i1", snapshotId: "sn1" },
};

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "GET /v1beta1/{name}/operations",
      "POST /v1beta1/{name}:cancel",
      "POST /v1beta1/{name}:restore",
      "POST /v1beta1/{name}:revert",
      "GET /v1beta1/{parent}/backups",
      "POST /v1beta1/{parent}/backups",
      "GET /v1beta1/{parent}/instances",
      "POST /v1beta1/{parent}/instances",
      "GET /v1beta1/{parent}/shares",
      "POST /v1beta1/{parent}/shares",
      "GET /v1beta1/{parent}/snapshots",
      "POST /v1beta1/{parent}/snapshots",
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(16);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("file.projects.locations."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listLocations encodes the resource name and query parameters", async () => {
    const payload = { locations: [{ name: "projects/demo/locations/us-east1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listLocations({
      name: "projects/demo",
      filter: "displayName=tokyo",
      pageSize: 10,
      includeUnrevealedLocations: true,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://file.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/demo/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("includeUnrevealedLocations")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path templates keep resource hierarchy while escaping unsafe characters", () => {
    const client = new OrchidClient();
    expect(client.resolvePath("/v1beta1/{name}", { name: "projects/demo/locations/us-east1/operations/op 1" })).toBe(
      "/v1beta1/projects/demo/locations/us-east1/operations/op%201"
    );
    expect(client.resolvePath("/v1beta1/{parent}/backups", { parent: "projects/demo/locations/us-east1" })).toBe(
      "/v1beta1/projects/demo/locations/us-east1/backups"
    );
    expect(() => client.resolvePath("/v1beta1/{name}", {})).toThrow("Missing required path parameter: name");
    expect(() => client.resolvePath("/v1beta1/{name}", { name: "" })).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("deleteOperation sends DELETE with the force flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteOperation({ name: "projects/demo/operations/op1", force: true });
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/demo/operations/op1");
    expect(url.searchParams.get("force")).toBe("true");
  });

  test("patchSnapshot sends a JSON body with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new OrchidClient({ fetch });
    const body = { description: "nightly" };
    await client.patchSnapshot({ name: "projects/demo/snapshots/s1", updateMask: "description", body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("description");
  });

  test("action endpoints post to the colon-suffixed paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/2" }));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation({ name: "projects/demo/operations/op1", body: {} });
    await client.restoreInstance({
      name: "projects/demo/instances/i1",
      body: { fileShare: "vol1", sourceBackup: "b1" },
    });
    await client.revertInstance({ name: "projects/demo/instances/i1", body: { targetSnapshotId: "s1" } });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1beta1/projects/demo/operations/op1:cancel",
      "/v1beta1/projects/demo/instances/i1:restore",
      "/v1beta1/projects/demo/instances/i1:revert",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls[1]?.body).toBe(JSON.stringify({ fileShare: "vol1", sourceBackup: "b1" }));
  });

  test("collection list and create endpoints share the parent template", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextPageToken: "t" }));
    const client = createClient({ fetch });
    await client.listBackups({ parent: "projects/demo/locations/us-east1", orderBy: "name desc" });
    await client.createBackup({ parent: "projects/demo/locations/us-east1", backupId: "b1", body: { description: "x" } });
    await client.listInstances({ parent: "projects/demo/locations/us-east1", pageSize: 2 });
    await client.createInstance({ parent: "projects/demo/locations/us-east1", instanceId: "i1" });
    await client.listShares({ parent: "projects/demo/instances/i1" });
    await client.createShare({ parent: "projects/demo/instances/i1", shareId: "s1" });
    await client.listSnapshots({ parent: "projects/demo/instances/i1" });
    await client.createSnapshot({ parent: "projects/demo/instances/i1", snapshotId: "sn1" });
    const seen = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(seen).toEqual([
      "GET /v1beta1/projects/demo/locations/us-east1/backups",
      "POST /v1beta1/projects/demo/locations/us-east1/backups",
      "GET /v1beta1/projects/demo/locations/us-east1/instances",
      "POST /v1beta1/projects/demo/locations/us-east1/instances",
      "GET /v1beta1/projects/demo/instances/i1/shares",
      "POST /v1beta1/projects/demo/instances/i1/shares",
      "GET /v1beta1/projects/demo/instances/i1/snapshots",
      "POST /v1beta1/projects/demo/instances/i1/snapshots",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("orderBy")).toBe("name desc");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("backupId")).toBe("b1");
  });

  test("injects the API key and bearer token into every request", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch, apiKey: "api-key", accessToken: "token" });
    await client.listOperations({ name: "projects/demo" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("access_token")).toBe("token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations({ name: "projects/demo" })).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listInstances({ parent: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation({ name: "projects/demo/operations/op1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listShares({ parent: "projects/demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSnapshots({ parent: "projects/demo" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(TOOL_SAMPLES[tool.name] ?? {}).success).toBe(true);
    }
  });

  test("every tool handler executes a real request against the mock HTTP server", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    for (const tool of tools) {
      const sample = TOOL_SAMPLES[tool.name];
      if (!sample) {
        throw new Error(`missing sample input for tool ${tool.name}`);
      }
      const result = await tool.handler(sample);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify({ ok: true }));
    }
    expect(calls).toHaveLength(16);
    expect(calls.map((call) => call.method)).toEqual(SDK_ENDPOINTS.map((entry) => entry.method));
    expect(calls.map((call) => new URL(call.url).pathname.split("/")[2])).toEqual([
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
      "projects",
    ]);
  });

  test("list tool returns text content and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("locations_list", { name: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("invalid input is rejected by the Zod schema before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingName = await server.callTool("operations_get", {});
    expect(missingName.isError).toBe(true);
    expect(missingName.content[0]?.text).toContain("Invalid input");
    const badPageSize = await server.callTool("backups_list", { parent: "projects/demo", pageSize: -1 });
    expect(badPageSize.isError).toBe(true);
    const wrongEnum = await server.callTool("locations_list", { name: "projects/demo", alt: "yaml" });
    expect(wrongEnum.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-googleapis.com-file-v1beta1-openapi");
    expect(server.version).toBe("0.0.1");
  });
});
