import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /v1/{parent}/instances");
    expect(keys).toContain("POST /v1/{parent}/clusters");
    expect(keys).toContain("POST /v1/{name}:rescheduleMaintenance");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("redis.projects.locations."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listInstances encodes the parent path and page params", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [{ name: "projects/p/locations/l/instances/i" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listInstances({ parent: "projects/p/locations/us-east1", pageSize: 10 });
    expect(result.instances).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/projects/p/locations/us-east1/instances");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createInstance posts a JSON body with instanceId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/123", done: false }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    const operation = await client.createInstance({
      parent: "projects/p/locations/us-east1",
      instanceId: "my-redis",
      body: { displayName: "cache", memorySizeGb: 1, tier: "BASIC" },
    });
    expect(operation.name).toBe("operations/123");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("instanceId")).toBe("my-redis");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "cache", memorySizeGb: 1, tier: "BASIC" });
  });

  test("getAuthString and patchInstance address the same resource differently", async () => {
    const { fetch, calls } = mockFetch(() => json({ authString: "secret" }));
    const client = new OrchidClient({ fetch });
    await client.getAuthString({ name: "projects/p/locations/l/instances/i" });
    await client.patchInstance({
      name: "projects/p/locations/l/instances/i",
      updateMask: "displayName",
      body: { displayName: "renamed" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/instances/i/authString");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/instances/i");
    expect(calls[1]?.method).toBe("PATCH");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("displayName");
  });

  test("cancelOperation posts to the verb-suffixed path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation({ name: "projects/p/locations/l/operations/op1" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/operations/op1:cancel");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "quota" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations({ name: "projects/p" })).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations({ name: "projects/p" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation({ name: "projects/p/locations/l/operations/op" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteOperation({ name: "operations/1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported base URL protocols (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/v1/projects")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getOperation({ name: "operations/1" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listClusters({ parent: "projects/p/locations/l" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_instances tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ instances: [{ name: "i1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_instances");
    if (!tool) {
      throw new Error("list_instances tool missing");
    }
    const result = await tool.handler({ parent: "projects/p/locations/l" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"instances":[{"name":"i1"}]}');
  });

  test("create_instance handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_instance", { parent: "projects/p/locations/l" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_instance", {
      parent: "projects/p/locations/l",
      body: { memorySizeGb: 1 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upgrade_instance tool posts its request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upgrade_instance", {
      name: "projects/p/locations/l/instances/i",
      body: { redisVersion: "REDIS_7_0" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l/instances/i:upgrade");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ redisVersion: "REDIS_7_0" });
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
