import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AppCheckClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("POST /v1/{app}:exchangeAppAttestAssertion");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("POST /v1/{parent}/services:batchUpdate");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("firebaseappcheck."))).toBe(true);
  });
});

describe("AppCheckClient", () => {
  test("listServices encodes the resource name and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ name: "projects/1/services/firestore.googleapis.com" }] }));
    const client = new AppCheckClient({ fetch, apiKey: "test-key" });
    const result = await client.listServices("projects/123", { pageSize: 10, pageToken: "next" });
    expect(result.services?.[0]?.name).toBe("projects/1/services/firestore.googleapis.com");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://firebaseappcheck.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/123/services");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("exchangeAppAttestAssertion posts a JSON body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "abc", ttl: "3600s" }));
    const client = createClient({ fetch, accessToken: "oauth-token" });
    const token = await client.exchangeAppAttestAssertion("projects/1/apps/ios", {
      artifact: "art",
      assertion: "ass",
      challenge: "chal",
    });
    expect(token.token).toBe("abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/1/apps/ios:exchangeAppAttestAssertion");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ artifact: "art", assertion: "ass", challenge: "chal" });
  });

  test("batchGetAppAttestConfigs repeats the names query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ configs: [{ name: "projects/1/apps/a/appAttestConfig" }] }));
    const client = new AppCheckClient({ fetch });
    const response = await client.batchGetAppAttestConfigs("projects/1", [
      "projects/1/apps/a/appAttestConfig",
      "projects/1/apps/b/appAttestConfig",
    ]);
    expect(response.configs).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/1/apps/-/appAttestConfig:batchGet");
    expect(url.searchParams.getAll("names")).toEqual([
      "projects/1/apps/a/appAttestConfig",
      "projects/1/apps/b/appAttestConfig",
    ]);
  });

  test("updateService patches with updateMask and a Service body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/1/services/x", enforcementMode: "ENFORCED" }));
    const client = new AppCheckClient({ fetch });
    const service = await client.updateService(
      "projects/1/services/firebasestorage.googleapis.com",
      { name: "projects/1/services/firebasestorage.googleapis.com", enforcementMode: "ENFORCED" },
      "enforcement_mode"
    );
    expect(service.enforcementMode).toBe("ENFORCED");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/1/services/firebasestorage.googleapis.com");
    expect(url.searchParams.get("updateMask")).toBe("enforcement_mode");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteDebugToken sends DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AppCheckClient({ fetch });
    const result = await client.deleteDebugToken("projects/1/apps/a/debugTokens/b");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/1/apps/a/debugTokens/b");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new AppCheckClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServices("projects/1")).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new AppCheckClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getService("projects/1/services/x").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new AppCheckClient({ fetch, maxRetries: 3 });
    await expect(client.listDebugTokens("projects/1/apps/a")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AppCheckClient({ fetch, maxRetries: 0 });
    await expect(client.getService("projects/1/services/x")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AppCheckClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServices("projects/1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves an async access-token provider per request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => json({ token: "t" }));
    const client = new AppCheckClient({
      fetch,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.exchangeCustomToken("projects/1/apps/a", { customToken: "c" });
    await client.exchangeCustomToken("projects/1/apps/a", { customToken: "c" });
    expect(issued).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new AppCheckClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/1/services/x" })).toThrow("Unsupported protocol");
  });

  test("rejects path traversal segments in resource names", () => {
    const client = new AppCheckClient();
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/1/../../secret" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.name)).toContain("exchange_app_attest_assertion");
  });

  test("list_services handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ name: "projects/1/services/x" }], nextPageToken: "n" }));
    const tools = createMcpTools(new AppCheckClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_services");
    if (!tool) {
      throw new Error("list_services tool missing");
    }
    const result = await tool.handler({ parent: "projects/1", pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      services: [{ name: "projects/1/services/x" }],
      nextPageToken: "n",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new AppCheckClient({ fetch }));
    const invalid = await server.callTool("exchange_debug_token", { app: "projects/1/apps/a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("exchange_debug_token", {
      app: "projects/1/apps/a",
      debugToken: "secret",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("batch_update_services forwards requests to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ services: [{ enforcementMode: "OFF" }] }));
    const server = createMcpServer(new AppCheckClient({ fetch }));
    const result = await server.callTool("batch_update_services", {
      parent: "projects/1",
      updateMask: "enforcement_mode",
      requests: [
        {
          name: "projects/1/services/firestore.googleapis.com",
          service: { name: "projects/1/services/firestore.googleapis.com", enforcementMode: "OFF" },
        },
      ],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/1/services:batchUpdate");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      updateMask: "enforcement_mode",
      requests: [
        {
          name: "projects/1/services/firestore.googleapis.com",
          service: { name: "projects/1/services/firestore.googleapis.com", enforcementMode: "OFF" },
        },
      ],
    });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new AppCheckClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
    expect(server.name).toBe("apisguru-apis-googleapis.com-firebaseappcheck-v1-openapi");
  });
});
