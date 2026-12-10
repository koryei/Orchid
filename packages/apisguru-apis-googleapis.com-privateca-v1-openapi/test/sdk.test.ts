import { describe, expect, test } from "bun:test";
import { ApiError, PrivateCaClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const BASE = "https://privateca.googleapis.com";
const OPERATION = "projects/demo/locations/us-central1/operations/op-1";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation with resolved paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(25);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("privateca.projects.locations.caPools.fetchCaCerts")).toEqual({
      method: "POST",
      path: "/v1/{caPool}:fetchCaCerts",
      operationId: "privateca.projects.locations.caPools.fetchCaCerts",
    });
    expect(byId.get("privateca.projects.locations.operations.delete")?.method).toBe("DELETE");
    expect(byId.get("privateca.projects.locations.operations.delete")?.path).toBe("/v1/{name}");
    expect(byId.get("privateca.projects.locations.certificateTemplates.patch")?.method).toBe("PATCH");
    expect(byId.get("privateca.projects.locations.list")?.path).toBe("/v1/{name}/locations");
    expect(byId.get("privateca.projects.locations.operations.list")?.path).toBe("/v1/{name}/operations");
    expect(byId.get("privateca.projects.locations.caPools.certificateAuthorities.fetch")?.path).toBe(
      "/v1/{name}:fetch"
    );
    expect(byId.get("privateca.projects.locations.caPools.certificates.list")?.path).toBe(
      "/v1/{parent}/certificates"
    );
    expect(byId.get("privateca.projects.locations.certificateTemplates.testIamPermissions")?.path).toBe(
      "/v1/{resource}:testIamPermissions"
    );
  });
});

describe("PrivateCaClient", () => {
  test("fetchCaCerts calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ caCerts: [{ certificates: ["pem"] }] }));
    const client = new PrivateCaClient({ fetch });
    const pool = "projects/demo/locations/us-central1/caPools/pool";
    const result = await client.fetchCaCerts(pool, { body: { requestId: "abc" } });
    expect(result).toEqual({ caCerts: [{ certificates: ["pem"] }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${pool}:fetchCaCerts`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ requestId: "abc" });
  });

  test("call() forwards query parameters and keeps resource-name path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ caPools: [] }));
    const client = createClient({ fetch });
    await client.call("privateca.projects.locations.caPools.list", {
      path: { parent: "projects/demo/locations/us-central1" },
      query: { pageSize: 10, filter: "tier = ENTERPRISE", orderBy: "name", pageToken: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/locations/us-central1/caPools");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("tier = ENTERPRISE");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("call() serialises JSON bodies and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATION, done: true }));
    const client = new PrivateCaClient({ fetch, accessToken: "test-token" });
    await client.call("privateca.projects.locations.operations.cancel", {
      path: { name: OPERATION },
      body: {},
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.url).toBe(`${BASE}/v1/${OPERATION}:cancel`);
  });

  test("rejects path traversal and unknown operations", async () => {
    const client = new PrivateCaClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("privateca.projects.locations.operations.get", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("privateca.projects.locations.operations.get", { path: { name: "a\\b" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("privateca.projects.locations.operations.get", { path: { name: "a%2Fb" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("privateca.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps same-origin URLs", () => {
    expect(() => new PrivateCaClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/ops")).toThrow(
      "Unsupported protocol"
    );
    expect(new PrivateCaClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/ops").toString()).toBe(
      "https://example.test/api/v1/ops"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new PrivateCaClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation(OPERATION)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new PrivateCaClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation(OPERATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new PrivateCaClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation(OPERATION)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PrivateCaClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation(OPERATION)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new PrivateCaClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getOperation(
        OPERATION
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new PrivateCaClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getOperation(OPERATION)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PrivateCaClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation(OPERATION, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: OPERATION } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "../secret" } }).success).toBe(false);
    }
    expect(toolNameFor("privateca.projects.locations.caPools.list")).toBe("projects_locations_ca_pools_list");
    expect(toolNameFor("privateca.projects.locations.certificateTemplates.getIamPolicy")).toBe(
      "projects_locations_certificate_templates_get_iam_policy"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OPERATION, done: false }));
    const tools = createMcpTools(new PrivateCaClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "privateca.projects.locations.operations.get");
    if (!tool) {
      throw new Error("operations get tool missing");
    }
    const result = await tool.handler({ path: { name: OPERATION } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${OPERATION}","done":false}`);
    expect(calls[0]?.url).toBe(`${BASE}/v1/${OPERATION}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new PrivateCaClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("privateca.projects.locations.operations.get");
    const invalid = await server.callTool(name, { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: OPERATION } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PrivateCaClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-privateca-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
