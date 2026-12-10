import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const STACKS = {
  value: [
    {
      name: "node",
      display: "Node",
      majorVersions: [{ displayVersion: "20", runtimeVersion: "20", isDefault: true }],
    },
  ],
};

const OPERATIONS = {
  value: [{ name: "Microsoft.Web/sites/Read", origin: "user,system", display: { operation: "Get Web App" } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Web/availableStacks",
      "GET /providers/Microsoft.Web/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAvailableStacks hits the provider path with api-version and osTypeSelected", async () => {
    const { fetch, calls } = mockFetch(() => json(STACKS));
    const client = new OrchidClient({ fetch });
    const result = await client.getAvailableStacks({ osTypeSelected: "Linux" });
    expect(result).toEqual(STACKS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Web/availableStacks");
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(url.searchParams.get("osTypeSelected")).toBe("Linux");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations omits osTypeSelected and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = createClient({ fetch });
    const result = await client.listOperations({ apiVersion: "2020-01-01" });
    expect(result).toEqual(OPERATIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Web/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.has("osTypeSelected")).toBe(false);
  });

  test("getAvailableStacksOnPrem expands the subscriptionId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(STACKS));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    const sub = "00000000-0000-0000-0000-000000000000";
    await client.getAvailableStacksOnPrem({ subscriptionId: sub, osTypeSelected: "Windows" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/arm/subscriptions/${sub}/providers/Microsoft.Web/availableStacks`);
    expect(url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(url.searchParams.get("osTypeSelected")).toBe("Windows");
  });

  test("sends the bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, bearerToken: "token-value" });
    await client.listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OPERATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAvailableStacks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Web/operations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks")
    ).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection during requests", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks", undefined, {
        subscriptionId: "../../etc/passwd",
      })
    ).toThrow("Invalid path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /providers/Microsoft.Web/availableStacks",
      "GET /providers/Microsoft.Web/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_operations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_operations");
    if (!tool) {
      throw new Error("list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(OPERATIONS);
  });

  test("get_available_stacks_on_prem validates input and passes subscriptionId", async () => {
    const { fetch, calls } = mockFetch(() => json(STACKS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_available_stacks_on_prem", { osTypeSelected: "Linux" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_available_stacks_on_prem", {
      subscriptionId: "11111111-1111-1111-1111-111111111111",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url).toContain("/subscriptions/11111111-1111-1111-1111-111111111111/");
  });

  test("get_available_stacks reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_available_stacks", { osTypeSelected: "Windows" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rejects an invalid osTypeSelected enum value", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(STACKS)).fetch }));
    const result = await server.callTool("get_available_stacks", { osTypeSelected: "Solaris" });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(OPERATIONS)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
