import { describe, expect, test } from "bun:test";
import path from "node:path";
import {
  ApiError,
  DEFAULT_BASE_URL,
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

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths: Record<string, Record<string, SpecOperation | undefined>>;
}

const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-googleapis.com-gkehub-v1beta-openapi.json"
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

async function specEndpoints(): Promise<string[]> {
  const doc = (await Bun.file(SPEC_PATH).json()) as SpecDocument;
  const keys: string[] = [];
  for (const [endpointPath, item] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      if (item[method] && typeof item[method] === "object") {
        keys.push(`${method.toUpperCase()} ${endpointPath}`);
      }
    }
  }
  return keys;
}

describe("endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", async () => {
    const expected = await specEndpoints();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBe(25);
    expect(actual.length).toBe(expected.length);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("every endpoint has a unique non-empty operation id", () => {
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("records the documented methods for custom verb paths", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("gkehub.projects.locations.operations.cancel")?.method).toBe("POST");
    expect(byId.get("gkehub.projects.locations.operations.cancel")?.path).toBe("/v1beta/{name}:cancel");
    expect(byId.get("gkehub.projects.locations.list")?.method).toBe("GET");
    expect(byId.get("gkehub.projects.locations.list")?.path).toBe("/v1beta/{name}/locations");
    expect(byId.get("gkehub.projects.locations.scopes.testIamPermissions")?.method).toBe("POST");
  });
});

describe("GkeHubClient", () => {
  test("uses the OpenAPI server as default base URL", () => {
    expect(DEFAULT_BASE_URL).toBe("https://gkehub.googleapis.com/");
    expect(new GkeHubClient().baseUrl).toBe("https://gkehub.googleapis.com/");
  });

  test("listLocations calls the typed endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "global" }] }));
    const client = new GkeHubClient({ fetch });
    const result = await client.listLocations("projects/demo");
    expect(result).toEqual({ locations: [{ locationId: "global" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/projects/demo/locations`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and drops empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [] }));
    const client = createClient({ fetch });
    await client.call("gkehub.projects.locations.memberships.list", {
      path: { parent: "projects/demo/locations/global" },
      query: { pageSize: 10, filter: "state = READY", pageToken: undefined, orderBy: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/demo/locations/global/memberships");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("state = READY");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(url.searchParams.has("orderBy")).toBe(false);
  });

  test("call() serialises JSON bodies and bearer auth for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new GkeHubClient({ fetch, accessToken: "test-token" });
    await client.call("gkehub.projects.locations.memberships.create", {
      path: { parent: "projects/demo/locations/global" },
      query: { membershipId: "cluster-1" },
      body: { name: "cluster-1", labels: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "cluster-1",
      labels: { env: "test" },
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("membershipId")).toBe("cluster-1");
  });

  test("rejects path traversal, missing parameters and unknown operations", async () => {
    const client = new GkeHubClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("gkehub.projects.locations.list", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("gkehub.projects.locations.list", { path: { name: "projects/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("gkehub.projects.locations.list", { path: { name: "projects//locations" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("gkehub.projects.locations.list", { path: { name: "projects\\demo" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("gkehub.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1beta/{name}/locations", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/v1beta/{name}/locations", { name: "" })).toThrow(
      "Empty path parameter"
    );
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new GkeHubClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new GkeHubClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1beta/x").toString()).toBe(
      "https://example.test/api/v1beta/x"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new GkeHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new GkeHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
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
    const client = new GkeHubClient({ fetch, maxRetries: 3 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GkeHubClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new GkeHubClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listLocations(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new GkeHubClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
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
    await expect(client.listLocations("projects/demo", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../secret" } }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(toolNameFor("gkehub.projects.locations.memberships.bindings.create")).toBe(
      "projects_locations_memberships_bindings_create"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ scopes: [{ name: "scope-1" }] }));
    const tools = createMcpTools(new GkeHubClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "gkehub.projects.locations.scopes.list");
    if (!tool) {
      throw new Error("scopes list tool missing");
    }
    const result = await tool.handler({ path: { parent: "projects/demo/locations/global" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"scopes":[{"name":"scope-1"}]}');
    expect(calls[0]?.url).toBe(`${BASE}/v1beta/projects/demo/locations/global/scopes`);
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
    expect(server.name).toBe("apisguru-apis-googleapis.com-gkehub-v1beta-openapi");
    expect(server.version).toBe("v1beta");
  });
});
