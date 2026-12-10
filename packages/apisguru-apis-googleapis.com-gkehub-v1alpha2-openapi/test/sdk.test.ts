import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GkeHubClient,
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

const BASE = "https://gkehub.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation with method, path and operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("gkehub.projects.locations.list")).toEqual({
      method: "GET",
      path: "/v1alpha2/{name}/locations",
      operationId: "gkehub.projects.locations.list",
    });
    expect(byId.get("gkehub.projects.locations.operations.delete")?.method).toBe("DELETE");
    expect(byId.get("gkehub.projects.locations.memberships.create")?.path).toBe(
      "/v1alpha2/{parent}/memberships"
    );
    expect(byId.get("gkehub.projects.locations.memberships.patch")?.method).toBe("PATCH");
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("GkeHubClient", () => {
  test("listLocations calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "global" }] }));
    const client = new GkeHubClient({ fetch });
    const result = await client.listLocations("projects/demo");
    expect(result).toEqual({ locations: [{ locationId: "global" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha2/projects/demo/locations`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps nested resource names", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [] }));
    const client = createClient({ fetch });
    await client.call("gkehub.projects.locations.memberships.list", {
      path: { parent: "projects/demo/locations/global" },
      query: { pageSize: 10, filter: "state = CREATING", orderBy: "name", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha2/projects/demo/locations/global/memberships");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state = CREATING");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies for write operations and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/create-1" }));
    const client = new GkeHubClient({ fetch, accessToken: "test-token", apiKey: "test-key" });
    await client.call("gkehub.projects.locations.memberships.create", {
      path: { parent: "projects/demo/locations/global" },
      query: { membershipId: "cluster-a" },
      body: { name: "projects/demo/locations/global/memberships/cluster-a" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "projects/demo/locations/global/memberships/cluster-a",
    });
    expect(url.searchParams.get("membershipId")).toBe("cluster-a");
    expect(url.searchParams.get("key")).toBe("test-key");
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new GkeHubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("gkehub.projects.locations.list", { path: { name: "../../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("gkehub.projects.locations.list", { path: { name: "/projects/demo" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("gkehub.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha2/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new GkeHubClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha2/x")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new GkeHubClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha2/x").toString()
    ).toBe("https://example.test/api/v1alpha2/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new GkeHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/demo/locations/global/operations/1")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new GkeHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getOperation("projects/demo/locations/global/operations/1")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new GkeHubClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("projects/demo/locations/global/operations/1")).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GkeHubClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new GkeHubClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getOperation(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new GkeHubClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getOperation("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GkeHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/demo", { signal: controller.signal })).rejects.toThrow(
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
      expect(tool.inputSchema.safeParse({ path: { name: "../escape" } }).success).toBe(false);
    }
    expect(toolNameFor("gkehub.projects.locations.memberships.testIamPermissions")).toBe(
      "projects_locations_memberships_test_iam_permissions"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [{ name: "op-1" }] }));
    const tools = createMcpTools(new GkeHubClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "gkehub.projects.locations.operations.list");
    if (!tool) {
      throw new Error("operations list tool missing");
    }
    const result = await tool.handler({
      path: { name: "projects/demo/locations/global" },
      query: { pageSize: 5 },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"operations\":[{\"name\":\"op-1\"}]}");
    expect(calls[0]?.url).toBe(
      `${BASE}/v1alpha2/projects/demo/locations/global/operations?pageSize=5`
    );
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new GkeHubClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("gkehub.projects.locations.list");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new GkeHubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-gkehub-v1alpha2-openapi");
    expect(server.version).toBe("v1alpha2");
  });
});
