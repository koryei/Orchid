import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers all 44 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(44);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(44);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "GET")).toHaveLength(24);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "POST")).toHaveLength(8);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "DELETE")).toHaveLength(6);
    expect(SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "PATCH")).toHaveLength(6);
  });
});

describe("OrchidClient", () => {
  test("appsGet resolves templated paths and sends a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apps/myapp", servingStatus: "SERVING" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const app = await client.appsGet({ path: { appsId: "myapp" }, query: { includeExtraData: "INCLUDE_EXTRA_DATA_NONE" } });
    expect(app).toEqual({ name: "apps/myapp", servingStatus: "SERVING" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appengine.googleapis.com");
    expect(url.pathname).toBe("/v1beta/apps/myapp");
    expect(url.searchParams.get("includeExtraData")).toBe("INCLUDE_EXTRA_DATA_NONE");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("appsCreate serialises the JSON body with the POST method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apps/operations/create" }));
    const client = createClient({ fetch });
    const payload = { id: "myapp", locationId: "us-central" };
    await client.appsCreate({ body: payload });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/apps");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(payload);
  });

  test("versionsPatch forwards path params, query params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new OrchidClient({ fetch });
    await client.versionsPatch({
      path: { appsId: "myapp", servicesId: "default", versionsId: "v1" },
      query: { updateMask: "servingStatus" },
      body: { servingStatus: "STOPPED" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/apps/myapp/services/default/versions/v1");
    expect(url.searchParams.get("updateMask")).toBe("servingStatus");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ servingStatus: "STOPPED" });
  });

  test("instancesDebug targets the colon-suffixed custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/debug" }));
    const client = new OrchidClient({ fetch });
    await client.instancesDebug({
      path: { appsId: "myapp", servicesId: "default", versionsId: "v1", instancesId: "instance-1" },
      body: { sshKey: "user:ssh-rsa AAAA user" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/apps/myapp/services/default/versions/v1/instances/instance-1:debug");
    expect(calls[0]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ services: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesList({ path: { appsId: "myapp" } })).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList({ path: { appsId: "myapp" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.appsGet({ path: { appsId: "myapp" } })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.appsGet({ path: { appsId: "myapp" } })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsafe values", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1beta/apps/{appsId}")).toThrow("Missing required path parameter: appsId");
    expect(() => client.buildUrl("/v1beta/apps/{appsId}", { appsId: "../projects" })).toThrow("Unsafe path parameter");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/apps")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.appsGet({ path: { appsId: "myapp" }, options: { signal: controller.signal } })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(44);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("apps_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "apps/myapp", id: "myapp" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "appengine_apps_get");
    if (!tool) {
      throw new Error("appengine_apps_get tool missing");
    }
    const result = await tool.handler({ appsId: "myapp", includeExtraData: "INCLUDE_EXTRA_DATA_NONE", alt: "json" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ name: "apps/myapp", id: "myapp" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/apps/myapp");
    expect(url.searchParams.get("includeExtraData")).toBe("INCLUDE_EXTRA_DATA_NONE");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("appengine_apps_create", { appsId: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("appengine_apps_create", { body: { id: "myapp" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(44);
    expect(server.name).toBe("apisguru-apis-googleapis.com-appengine-v1beta-openapi");
  });
});
