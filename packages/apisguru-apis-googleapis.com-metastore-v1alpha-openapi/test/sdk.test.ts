import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MetastoreClient,
  SDK_ENDPOINTS,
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

const BASE = "https://metastore.googleapis.com";

describe("endpoint manifest", () => {
  test("covers all 24 OpenAPI operations with method, path and operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(24);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("metastore.projects.locations.list")).toEqual({
      method: "GET",
      path: "/v1alpha/{name}/locations",
      operationId: "metastore.projects.locations.list",
    });
    expect(byId.get("metastore.projects.locations.services.restore")?.method).toBe("POST");
    expect(byId.get("metastore.projects.locations.services.migrationExecutions.delete")?.method).toBe(
      "DELETE"
    );
  });
});

describe("MetastoreClient", () => {
  test("listLocations calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new MetastoreClient({ fetch });
    const result = await client.listLocations("projects/demo");
    expect(result).toEqual({ locations: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha/projects/demo/locations`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps resource-name slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [] }));
    const client = createClient({ fetch });
    await client.call("metastore.projects.locations.services.list", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { pageSize: 10, filter: "state=ACTIVE", orderBy: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/demo/locations/us-central1/services");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state=ACTIVE");
    expect(url.searchParams.has("orderBy")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new MetastoreClient({ fetch, accessToken: "test-token" });
    await client.call("metastore.projects.locations.services.queryMetadata", {
      path: { service: "projects/demo/locations/us-central1/services/s1" },
      body: { query: "SHOW DATABASES" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "SHOW DATABASES" });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new MetastoreClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("metastore.projects.locations.list", { path: { name: "projects/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("metastore.projects.locations.list", { path: { name: "projects\\demo" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("metastore.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha/{name}/locations", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and respects custom base paths", () => {
    expect(() => new MetastoreClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new MetastoreClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha/x").toString()).toBe(
      "https://example.test/api/v1alpha/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new MetastoreClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices("projects/demo/locations/us-central1")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new MetastoreClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new MetastoreClient({ fetch, maxRetries: 3 });
    await expect(client.getMetadataImport("projects/demo/locations/us-central1/services/s1")).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MetastoreClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new MetastoreClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new MetastoreClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MetastoreClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/demo", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo" } }).success).toBe(true);
    }
    expect(toolNameFor("metastore.projects.locations.federations.list")).toBe(
      "projects_locations_federations_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/locations/us-central1" }));
    const tools = createMcpTools(new MetastoreClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "metastore.projects.locations.list");
    if (!tool) {
      throw new Error("locations list tool missing");
    }
    const result = await tool.handler({ path: { name: "projects/demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"projects/demo/locations/us-central1\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha/projects/demo/locations`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new MetastoreClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("metastore.projects.locations.list");
    const invalid = await server.callTool(name, { path: { name: "projects/../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MetastoreClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-metastore-v1alpha-openapi");
    expect(server.version).toBe("v1alpha");
  });
});
