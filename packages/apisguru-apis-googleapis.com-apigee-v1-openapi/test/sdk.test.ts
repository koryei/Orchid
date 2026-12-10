import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApigeeClient,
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

describe("SDK endpoint manifest", () => {
  test("covers all 120 OpenAPI operations with unique methods and paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(120);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(120);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /v1/{parent}/apis");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(keys).toContain("DELETE /v1/{parent}/resourcefiles/{type}/{name}");
  });
});

describe("ApigeeClient", () => {
  test("organizationsList builds the path and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ organizations: [{ organization: "acme" }] }));
    const client = new ApigeeClient({ fetch, accessToken: "token-123" });
    const result = await client.organizationsList({ parent: "organizations", pageSize: 5 });
    expect(result).toEqual({ organizations: [{ organization: "acme" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://apigee.googleapis.com");
    expect(url.pathname).toBe("/v1/organizations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("keeps multi-segment path parameters and encodes unsafe characters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = createClient({ fetch });
    await client.resourcefilesGet({
      parent: "organizations/acme/environments/prod",
      type: "js",
      name: "my file.js",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/organizations/acme/environments/prod/resourcefiles/js/my%20file.js"
    );
  });

  test("sends JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "organizations/acme/apis/p" }));
    const client = new ApigeeClient({ fetch });
    await client.apisCreate(
      { parent: "organizations/acme", name: "p" },
      { body: { description: "demo" } }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"description":"demo"}');
  });

  test("appends the API key query parameter when configured", () => {
    const client = new ApigeeClient({ apiKey: "secret-key" });
    const url = client.buildUrl("/v1/{parent}", { parent: "organizations" });
    expect(url.searchParams.get("key")).toBe("secret-key");
  });

  test("rejects missing path parameters, traversal and foreign protocols", () => {
    const client = new ApigeeClient();
    expect(() => client.buildUrl("/v1/{parent}")).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v1/{parent}", { parent: "../../etc" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new ApigeeClient({ baseUrl: "ftp://apigee.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new ApigeeClient({ baseUrl: "https://example.test/v1/" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/v1/v1/x"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new ApigeeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.organizationsGetProjectMapping({ name: "organizations/acme" })).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new ApigeeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.instancesList({ parent: "organizations/acme" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new ApigeeClient({ fetch, maxRetries: 3 });
    await expect(client.apisList({ parent: "organizations/acme" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new ApigeeClient({ fetch: malformed.fetch, maxRetries: 0 }).apisList({ parent: "organizations" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal and rejects CRLF header injection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApigeeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.apisList({ parent: "organizations" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");

    const injected = new ApigeeClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.apisList({ parent: "organizations" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const listApis = MCP_TOOLS.find((tool) => tool.path === "/v1/{parent}/apis" && tool.method === "GET");
    expect(listApis?.inputSchema.safeParse({ parent: "organizations/acme" }).success).toBe(true);
    expect(listApis?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("tool handler executes the SDK call and serialises the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ proxies: ["p1"] }));
    const tools = createMcpTools(new ApigeeClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "apigee.organizations.apis.list");
    if (!tool) {
      throw new Error("apis list tool missing");
    }
    const result = await tool.handler({ parent: "organizations/acme" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"proxies":["p1"]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/organizations/acme/apis");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new ApigeeClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("apigee_organizations_apis_list", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const traversal = await server.callTool("apigee_organizations_apis_list", { parent: "../secret" });
    expect(traversal.isError).toBe(true);

    const failure = await server.callTool("apigee_organizations_apis_list", { parent: "organizations/acme" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ApigeeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-apigee-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
