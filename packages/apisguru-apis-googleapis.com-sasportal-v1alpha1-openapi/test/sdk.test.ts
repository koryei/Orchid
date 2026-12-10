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

const BASE = "https://sasportal.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation with unique ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(24);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("sasportal.customers.list")).toEqual({
      method: "GET",
      path: "/v1alpha1/customers",
      operationId: "sasportal.customers.list",
    });
    expect(byId.get("sasportal.nodes.nodes.delete")?.method).toBe("DELETE");
    expect(byId.get("sasportal.nodes.nodes.patch")?.path).toBe("/v1alpha1/{name}");
    expect(byId.get("sasportal.nodes.devices.updateSigned")?.method).toBe("PATCH");
    expect(byId.get("sasportal.nodes.nodes.nodes.list")?.path).toBe("/v1alpha1/{parent}/nodes");
    expect(byId.get("sasportal.policies.test")?.method).toBe("POST");
  });
});

describe("SasPortalClient", () => {
  test("listCustomers calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ customers: [{ name: "customers/1" }] }));
    const client = new SasPortalClient({ fetch });
    const response = await client.listCustomers({ pageSize: 5, pageToken: "abc" });
    expect(response).toEqual({ customers: [{ name: "customers/1" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1alpha1/customers");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("abc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("resource names stay slash separated and verb suffixes are preserved", async () => {
    const { fetch, calls } = mockFetch(() => json({ nodes: [] }));
    const client = createClient({ fetch });
    await client.listNodes("nodes/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha1/nodes/1/nodes");
    await client.moveNode("customers/1/nodes/2", { destination: "nodes/3" });
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1alpha1/customers/1/nodes/2:move");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ destination: "nodes/3" });
  });

  test("call() forwards query parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ deployments: [] }));
    const client = createClient({ fetch });
    await client.call("sasportal.nodes.nodes.deployments.list", {
      path: { parent: "nodes/9" },
      query: { pageSize: 10, filter: "DIRECT_CHILDREN", pageToken: undefined, alt: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/nodes/9/deployments");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("DIRECT_CHILDREN");
    expect(url.searchParams.has("pageToken")).toBe(false);
    expect(url.searchParams.has("alt")).toBe(false);
  });

  test("call() serialises JSON bodies and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1" }));
    const client = new SasPortalClient({ fetch, accessToken: "test-token" });
    await client.call("sasportal.installer.validate", { body: { installerId: "cpi-1", secret: "s" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ installerId: "cpi-1", secret: "s" });
  });

  test("rejects path traversal, unknown operations and missing parameters", async () => {
    const client = new SasPortalClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getNode("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getNode("nodes/../1")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getNode("nodes/1\u0000")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getNode("nodes//1")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("sasportal.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v1alpha1/{name}", { name: "" })).toThrow("Empty path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new SasPortalClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1")).toThrow(
      "Unsupported protocol"
    );
    expect(new SasPortalClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1alpha1").toString()).toBe(
      "https://example.test/api/v1alpha1"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new SasPortalClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNode("nodes/1")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new SasPortalClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNode("nodes/1").catch((err: unknown) => err);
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
    await expect(client.getNode("nodes/1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SasPortalClient({ fetch, maxRetries: 0 });
    await expect(client.getNode("nodes/1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new SasPortalClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getNode(
        "nodes/1"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new SasPortalClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getNode("nodes/1")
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
    await expect(client.getNode("nodes/1", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "customers/1/nodes/2" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("sasportal.nodes.nodes.listGcpProjectDeployments")).toBe(
      "nodes_nodes_list_gcp_project_deployments"
    );
    expect(toolNameFor("sasportal.customers.setupSasAnalytics")).toBe("customers_setup_sas_analytics");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "nodes/1", displayName: "Root" }));
    const tools = createMcpTools(new SasPortalClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "sasportal.nodes.nodes.get");
    if (!tool) {
      throw new Error("nodes get tool missing");
    }
    const result = await tool.handler({ path: { name: "nodes/1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"nodes/1\",\"displayName\":\"Root\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/nodes/1`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new SasPortalClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("sasportal.nodes.nodes.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "nodes/1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new SasPortalClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-sasportal-v1alpha1-openapi");
    expect(server.version).toBe("v1alpha1");
  });
});
