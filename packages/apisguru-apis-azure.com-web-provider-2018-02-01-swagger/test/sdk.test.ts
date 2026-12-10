import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationStackCollection,
  type FetchLike,
  type OperationsDefinitionCollection,
} from "../src/client";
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

const STACKS: ApplicationStackCollection = {
  nextLink: "https://management.azure.com/next",
  value: [
    {
      name: "dotnet",
      display: ".NET",
      dependency: "none",
      majorVersions: [
        {
          displayVersion: "6.0",
          isDefault: true,
          runtimeVersion: "6.0",
          applicationInsights: true,
          minorVersions: [
            { displayVersion: "6.0", isDefault: true, isRemoteDebuggingEnabled: false, runtimeVersion: "6.0" },
          ],
        },
      ],
    },
  ],
};

const OPERATIONS: OperationsDefinitionCollection = {
  value: [
    {
      name: "Microsoft.Web/sites/Read",
      origin: "user,system",
      display: { provider: "Microsoft Web Apps", resource: "Web App", operation: "Get Web App" },
      properties: {
        serviceSpecification: {
          metricSpecifications: [
            { name: "CpuTime", unit: "Seconds", aggregationType: "Total", fillGapWithZero: true },
          ],
          logSpecifications: [{ name: "AppServiceHTTPLogs", displayName: "HTTP Logs" }],
        },
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Web/availableStacks",
      "GET /providers/Microsoft.Web/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAvailableStacks hits the availableStacks path with osTypeSelected and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(STACKS));
    const client = new OrchidClient({ fetch });
    const result = await client.getAvailableStacks({ osTypeSelected: "Linux" });
    expect(result).toEqual(STACKS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Web/availableStacks");
    expect(url.searchParams.get("osTypeSelected")).toBe("Linux");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAvailableStacks omits osTypeSelected when not provided", async () => {
    const { fetch, calls } = mockFetch(() => json(STACKS));
    const client = createClient({ fetch, apiVersion: "2018-02-01" });
    await client.getAvailableStacks();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("osTypeSelected")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("listOperations returns the operations collection and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Web/operations");
  });

  test("getAvailableStacksOnPrem interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(STACKS));
    const client = new OrchidClient({ fetch });
    const result = await client.getAvailableStacksOnPrem({
      subscriptionId: "sub id",
      osTypeSelected: "WindowsFunctions",
    });
    expect(result).toEqual(STACKS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Web/availableStacks");
    expect(url.searchParams.get("osTypeSelected")).toBe("WindowsFunctions");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STACKS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAvailableStacks()).resolves.toEqual(STACKS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Web/operations")).toThrow("Unsupported protocol");
    expect(() => client.getAvailableStacksOnPrem({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(STACKS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getAvailableStacks()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAvailableStacks({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(3);
    expect(keys).toContain("GET /providers/Microsoft.Web/availableStacks");
    expect(keys).toContain("GET /providers/Microsoft.Web/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks");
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
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("get_available_stacks_on_prem validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_available_stacks_on_prem", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_available_stacks_on_prem", { subscriptionId: "sub" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_available_stacks returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(STACKS)).fetch }));
    const ok = await server.callTool("get_available_stacks", { osTypeSelected: "Windows" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(STACKS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });

  test("get_available_stacks handler rejects an invalid osTypeSelected enum", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(STACKS)).fetch }));
    const tool = tools.find((entry) => entry.name === "get_available_stacks");
    if (!tool) {
      throw new Error("get_available_stacks tool missing");
    }
    const result = await tool.handler({ osTypeSelected: "Solaris" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
