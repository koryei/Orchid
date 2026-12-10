import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SasPortalClient,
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

const BASE = "https://prod-tt-sasportal.googleapis.com";
const SPEC_OPERATIONS = 24;

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(SPEC_OPERATIONS);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SPEC_OPERATIONS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SPEC_OPERATIONS);
  });

  test("keeps concrete paths and methods from the spec", () => {
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("prod_tt_sasportal.customers.list")).toEqual({
      method: "GET",
      path: "/v1alpha1/customers",
      operationId: "prod_tt_sasportal.customers.list",
    });
    expect(byId.get("prod_tt_sasportal.policies.set")?.method).toBe("POST");
    expect(byId.get("prod_tt_sasportal.nodes.nodes.delete")?.path).toBe("/v1alpha1/{name}");
    expect(byId.get("prod_tt_sasportal.nodes.devices.updateSigned")?.method).toBe("PATCH");
    expect(byId.get("prod_tt_sasportal.nodes.nodes.nodes.create")?.path).toBe("/v1alpha1/{parent}/nodes");
  });
});

describe("SasPortalClient", () => {
  test("listCustomers calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ customers: [{ name: "customers/1" }] }));
    const client = new SasPortalClient({ fetch });
    const response = await client.listCustomers();
    expect(response).toEqual({ customers: [{ name: "customers/1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/customers`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and keeps resource-name path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ nodes: [] }));
    const client = createClient({ fetch });
    await client.call("prod_tt_sasportal.nodes.nodes.nodes.list", {
      path: { parent: "customers/1/nodes/2" },
      query: { pageSize: 10, filter: "DIRECT_CHILDREN", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/customers/1/nodes/2/nodes");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("DIRECT_CHILDREN");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ assignments: [] }));
    const client = new SasPortalClient({ fetch, accessToken: "test-token" });
    await client.getPolicy({ resource: "nodes/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/policies:get`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ resource: "nodes/1" });
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new SasPortalClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("prod_tt_sasportal.nodes.nodes.get", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("prod_tt_sasportal.nodes.nodes.get", { path: { name: "customers/../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("prod_tt_sasportal.nodes.nodes.get", { path: { name: "customers/1%2F.." } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("prod_tt_sasportal.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured origin", () => {
    expect(() =>
      new SasPortalClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/customers")
    ).toThrow("Unsupported protocol");
    expect(
      new SasPortalClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha1/customers").toString()
    ).toBe("https://example.test/api/v1alpha1/customers");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new SasPortalClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCustomers()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new SasPortalClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCustomers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new SasPortalClient({ fetch, maxRetries: 3 });
    await expect(client.listCustomers()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SasPortalClient({ fetch, maxRetries: 0 });
    await expect(client.listCustomers()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new SasPortalClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listCustomers()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new SasPortalClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listCustomers()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SasPortalClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCustomers({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "nodes/1" } }).success).toBe(true);
    }
    expect(toolNameFor("prod_tt_sasportal.customers.listGcpProjectDeployments")).toBe(
      "customers_list_gcp_project_deployments"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "customers/1", displayName: "Demo" }));
    const tools = createMcpTools(new SasPortalClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "prod_tt_sasportal.customers.list");
    if (!tool) {
      throw new Error("customers list tool missing");
    }
    const result = await tool.handler({ query: { pageSize: 5 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"customers/1\",\"displayName\":\"Demo\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/customers?pageSize=5`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new SasPortalClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("prod_tt_sasportal.customers.list");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new SasPortalClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-prod_tt_sasportal-v1alpha1-openapi");
    expect(server.version).toBe("v1alpha1");
  });
});
