import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VmMigrationClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "https://vmmigration.googleapis.com";
const PARENT = "projects/demo/locations/us-central1";

describe("endpoint manifest", () => {
  test("covers all 34 operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(34);
    expect(keys.has("GET /v1alpha1/{parent}/sources")).toBe(true);
    expect(keys.has("POST /v1alpha1/{parent}/sources")).toBe(true);
    expect(keys.has("POST /v1alpha1/{datacenterConnector}:upgradeAppliance")).toBe(true);
    expect(keys.has("GET /v1alpha1/{source}:fetchInventory")).toBe(true);
    expect(keys.has("DELETE /v1alpha1/{name}")).toBe(true);
    expect(keys.has("PATCH /v1alpha1/{name}")).toBe(true);
  });

  test("records path parameters and request bodies per operation", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("vmmigration.projects.locations.sources.list")?.pathParams).toEqual(["parent"]);
    expect(
      byId.get("vmmigration.projects.locations.sources.migratingVms.pauseMigration")?.requestBody
    ).toBe("PauseMigrationRequest");
    expect(byId.get("vmmigration.projects.locations.list")?.method).toBe("GET");
  });
});

describe("VmMigrationClient", () => {
  test("call() builds the URL from the default base and path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [] }));
    const client = new VmMigrationClient({ fetch });
    const result = await client.call("vmmigration.projects.locations.sources.list", {
      path: { parent: PARENT },
    });
    expect(result).toEqual({ sources: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/${PARENT}/sources`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and drops empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [] }));
    const client = createClient({ fetch });
    await client.call("vmmigration.projects.locations.sources.list", {
      path: { parent: PARENT },
      query: { pageSize: 25, filter: "name = demo", orderBy: undefined, pageToken: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1alpha1/${PARENT}/sources`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("filter")).toBe("name = demo");
    expect(url.searchParams.has("orderBy")).toBe(false);
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies and sends the bearer token for POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new VmMigrationClient({ fetch, accessToken: "test-token" });
    await client.call("vmmigration.projects.locations.groups.addGroupMigration", {
      path: { group: `${PARENT}/groups/g1` },
      body: { migratingVm: `${PARENT}/sources/s1/migratingVms/vm1` },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/${PARENT}/groups/g1:addGroupMigration`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      migratingVm: `${PARENT}/sources/s1/migratingVms/vm1`,
    });
  });

  test("invoke() is typed against the Operations map and hits the right endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/us-central1" }));
    const client = new VmMigrationClient({ fetch });
    const response = await client.invoke("vmmigration.projects.locations.targetProjects.get", {
      path: { name: `${PARENT}/targetProjects/t1` },
      query: { view: "FULL" },
    });
    expect(response.name).toBe("projects/p/locations/us-central1");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/${PARENT}/targetProjects/t1?view=FULL`);
  });

  test("typed helpers hit the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new VmMigrationClient({ fetch });
    await client.listLocations("projects/demo");
    await client.fetchInventory(`${PARENT}/sources/s1`);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/projects/demo/locations`);
    expect(calls[1]?.url).toBe(`${BASE}/v1alpha1/${PARENT}/sources/s1:fetchInventory`);
  });

  test("rejects path traversal, control characters and unknown operations", async () => {
    const client = new VmMigrationClient({ fetch: mockFetch(() => json({})).fetch });
    for (const parent of ["../../secret", "projects/../secret", "a\\b", "a%2fb", "a\nb"]) {
      await expect(
        client.call("vmmigration.projects.locations.sources.list", { path: { parent } })
      ).rejects.toThrow("Unsafe path parameter");
    }
    expect(() => client.endpoint("vmmigration.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha1/{parent}/sources", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() => new VmMigrationClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1")).toThrow(
      "Unsupported protocol"
    );
    expect(new VmMigrationClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha1").toString()).toBe(
      "https://example.test/api/v1alpha1"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new VmMigrationClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new VmMigrationClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listLocations("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new VmMigrationClient({ fetch, maxRetries: 3 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VmMigrationClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new VmMigrationClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new VmMigrationClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VmMigrationClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/demo", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      const params = Object.fromEntries(
        tool.path
          .split("{")
          .slice(1)
          .map((part) => [part.split("}")[0], "projects/p/locations/l"])
      );
      expect(tool.inputSchema.safeParse({ path: params }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { ...params, extra: "y" } }).success).toBe(false);
      const hostile = Object.fromEntries(
        Object.keys(params).map((key) => [key, "../../x"])
      );
      expect(tool.inputSchema.safeParse({ path: hostile }).success).toBe(false);
    }
    expect(toolNameFor("vmmigration.projects.locations.sources.list")).toBe(
      "projects_locations_sources_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [{ name: "s1" }] }));
    const tools = createMcpTools(new VmMigrationClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "vmmigration.projects.locations.sources.list");
    if (!tool) {
      throw new Error("sources list tool missing");
    }
    const result = await tool.handler({ path: { parent: PARENT } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"sources\":[{\"name\":\"s1\"}]}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/${PARENT}/sources`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new VmMigrationClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("vmmigration.projects.locations.sources.list");
    const invalid = await server.callTool(name, { path: { parent: "../../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { parent: PARENT } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new VmMigrationClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-vmmigration-v1alpha1-openapi");
    expect(server.version).toBe("v1alpha1");
    expect(MCP_SERVER.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
