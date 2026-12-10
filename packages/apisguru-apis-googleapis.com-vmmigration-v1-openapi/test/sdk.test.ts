import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VmmigrationClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
const PARENT = "projects/demo/locations/us-central1/sources/src";

describe("endpoint manifest", () => {
  test("covers every operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(34);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("vmmigration.projects.locations.sources.list")).toEqual({
      method: "GET",
      path: "/v1/{parent}/sources",
      operationId: "vmmigration.projects.locations.sources.list",
    });
    expect(byId.get("vmmigration.projects.locations.targetProjects.delete")?.method).toBe("DELETE");
    expect(byId.get("vmmigration.projects.locations.sources.fetchInventory")?.path).toBe(
      "/v1/{source}:fetchInventory"
    );
  });
});

describe("VmmigrationClient", () => {
  test("typed listSources calls the endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [] }));
    const client = new VmmigrationClient({ fetch });
    const result = await client.listSources(PARENT);
    expect(result).toEqual({ sources: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${PARENT}/sources`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps slashes in path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ migratingVms: [] }));
    const client = createClient({ fetch });
    await client.call("vmmigration.projects.locations.sources.migratingVms.list", {
      path: { parent: PARENT },
      query: { pageSize: 10, filter: "state=ACTIVE", view: "MIGRATING_VM_VIEW_FULL", skip: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${PARENT}/migratingVms`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(url.searchParams.get("view")).toBe("MIGRATING_VM_VIEW_FULL");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new VmmigrationClient({ fetch, accessToken: "test-token" });
    await client.createSource(PARENT, { query: { sourceId: "src" }, body: { description: "demo" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sourceId")).toBe("src");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "demo" });
  });

  test("rejects path traversal, control characters and unknown operations", async () => {
    const client = new VmmigrationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("vmmigration.projects.locations.sources.list", { path: { parent: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("vmmigration.projects.locations.sources.list", { path: { parent: "a//b" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("vmmigration.projects.locations.sources.list", { path: { parent: "a\r\nb" } })
    ).rejects.toThrow("Invalid control character");
    expect(() => client.endpoint("vmmigration.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{parent}/sources", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new VmmigrationClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/sources")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new VmmigrationClient({ baseUrl: "https://example.test/api/v1" }).buildUrl("/v1/sources").toString()
    ).toBe("https://example.test/api/v1/v1/sources");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new VmmigrationClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGroups(PARENT)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new VmmigrationClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGroups(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new VmmigrationClient({ fetch, maxRetries: 3 });
    await expect(client.listGroups(PARENT)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VmmigrationClient({ fetch, maxRetries: 0 });
    await expect(client.listGroups(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new VmmigrationClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listGroups(
        PARENT
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new VmmigrationClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listGroups(PARENT)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VmmigrationClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listGroups(PARENT, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { parent: PARENT } }).success).toBe(true);
    }
    expect(toolNameFor("vmmigration.projects.locations.sources.migratingVms.list")).toBe(
      "projects_locations_sources_migrating_vms_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ sources: [{ name: "s1" }] }));
    const tools = createMcpTools(new VmmigrationClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "vmmigration.projects.locations.sources.list");
    if (!tool) {
      throw new Error("sources list tool missing");
    }
    const result = await tool.handler({ path: { parent: PARENT } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"sources\":[{\"name\":\"s1\"}]}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${PARENT}/sources`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new VmmigrationClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("vmmigration.projects.locations.sources.list");
    const invalid = await server.callTool(name, { path: { parent: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const absent = await server.callTool(name, {});
    expect(absent.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool(name, { path: { parent: PARENT } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new VmmigrationClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(server.listTools().map((tool) => tool.name)).size).toBe(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-vmmigration-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
