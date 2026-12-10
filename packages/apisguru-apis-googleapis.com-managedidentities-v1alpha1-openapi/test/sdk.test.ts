import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedIdentitiesClient,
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

const BASE = "https://managedidentities.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation with method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("managedidentities.projects.locations.list")).toEqual({
      method: "GET",
      path: "/v1alpha1/{name}/locations",
      operationId: "managedidentities.projects.locations.list",
    });
    expect(byId.get("managedidentities.projects.locations.global.peerings.delete")?.method).toBe("DELETE");
    expect(byId.get("managedidentities.projects.locations.global.domains.checkMigrationPermission")?.path).toBe(
      "/v1alpha1/{domain}:checkMigrationPermission"
    );
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("ManagedIdentitiesClient", () => {
  test("listDomains calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ domains: [{ name: "d1" }] }));
    const client = new ManagedIdentitiesClient({ fetch });
    const response = await client.listDomains("projects/demo/locations/global");
    expect(response).toEqual({ domains: [{ name: "d1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/projects/demo/locations/global/domains`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = createClient({ fetch });
    await client.call("managedidentities.projects.locations.list", {
      path: { name: "projects/demo" },
      query: { filter: "displayName=tokyo", pageSize: 5, pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/demo/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies and the bearer token for POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new ManagedIdentitiesClient({ fetch, accessToken: "test-token" });
    await client.createDomain("projects/demo/locations/global", {
      query: { domainName: "example.com" },
      body: { fqdn: "example.com", reservedIpRange: "10.0.0.0/24" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      fqdn: "example.com",
      reservedIpRange: "10.0.0.0/24",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("domainName")).toBe("example.com");
  });

  test("accepts nested resource names but rejects traversal and unknown operations", async () => {
    const client = new ManagedIdentitiesClient({ fetch: mockFetch(() => json({})).fetch });
    expect(
      client
        .buildUrl("/v1alpha1/{name}", { name: "projects/p/locations/global/domains/d" })
        .pathname
    ).toBe("/v1alpha1/projects/p/locations/global/domains/d");
    await expect(
      client.call("managedidentities.projects.locations.list", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("managedidentities.projects.locations.list", { path: { name: "projects//x" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("managedidentities.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new ManagedIdentitiesClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new ManagedIdentitiesClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha1").toString()
    ).toBe("https://example.test/api/v1alpha1");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "rate" }, 429, { "Retry-After": "0" })
        : json({ locations: [{ locationId: "global" }], nextPageToken: "p2" })
    );
    const client = new ManagedIdentitiesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listLocations("projects/demo");
    expect(result).toEqual({ locations: [{ locationId: "global" }], nextPageToken: "p2" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new ManagedIdentitiesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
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
    const client = new ManagedIdentitiesClient({ fetch, maxRetries: 3 });
    await expect(client.getPeering("projects/p/peerings/x")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ManagedIdentitiesClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new ManagedIdentitiesClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listLocations(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new ManagedIdentitiesClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ManagedIdentitiesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/demo", { signal: controller.signal })).rejects.toThrow("aborted");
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
      expect(tool.inputSchema.safeParse({ path: { name: "../etc" } }).success).toBe(false);
    }
    expect(toolNameFor("managedidentities.projects.locations.global.domains.resetAdminPassword")).toBe(
      "projects_locations_global_domains_reset_admin_password"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "global" }] }));
    const tools = createMcpTools(new ManagedIdentitiesClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "managedidentities.projects.locations.list");
    if (!tool) {
      throw new Error("locations list tool missing");
    }
    const result = await tool.handler({ path: { name: "projects/demo" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"locations\":[{\"locationId\":\"global\"}]}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/projects/demo/locations`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new ManagedIdentitiesClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("managedidentities.projects.locations.list");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const noPath = await server.callTool(name, {});
    expect(noPath.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ManagedIdentitiesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi");
    expect(server.version).toBe("v1alpha1");
  });
});
