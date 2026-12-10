import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationStackCollection,
  type FetchLike,
  type OperationCollection,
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

const stacksFixture: ApplicationStackCollection = {
  value: [
    {
      id: "/subscriptions/0000/providers/Microsoft.Web/availableStacks/node",
      name: "node",
      type: "Microsoft.Web/availableStacks",
      properties: {
        name: "node",
        display: "Node",
        majorVersions: [{ displayVersion: "18", runtimeVersion: "18.17.1", isDefault: true }],
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.Web/availableStacks?page=2",
};

const operationsFixture: OperationCollection = {
  value: [
    {
      name: "Microsoft.Web/sites/Read",
      origin: "user,system",
      display: {
        provider: "Microsoft Web Apps",
        resource: "Web App",
        operation: "Get Web App",
        description: "Get the properties of a Web App",
      },
      properties: {
        serviceSpecification: {
          metricSpecifications: [{ name: "CpuTime", unit: "Seconds", aggregationType: "Total" }],
        },
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Web/availableStacks",
      "GET /providers/Microsoft.Web/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAvailableStacks hits the provider path with api-version and os filter", async () => {
    const { fetch, calls } = mockFetch(() => json(stacksFixture));
    const client = new OrchidClient({ fetch });
    const result = await client.getAvailableStacks({ osTypeSelected: "Linux" });
    expect(result).toEqual(stacksFixture);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Web/availableStacks");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(url.searchParams.get("osTypeSelected")).toBe("Linux");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations decodes the operation collection", async () => {
    const { fetch, calls } = mockFetch(() => json(operationsFixture));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.listOperations();
    expect(result.value[0]?.name).toBe("Microsoft.Web/sites/Read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Web/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getAvailableStacksOnPrem interpolates and encodes the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAvailableStacksOnPrem({
      subscriptionId: "00000000-0000-0000-0000-000000000000",
      osTypeSelected: "WindowsFunctions",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/00000000-0000-0000-0000-000000000000/providers/Microsoft.Web/availableStacks"
    );
    expect(url.searchParams.get("osTypeSelected")).toBe("WindowsFunctions");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");

    const hostile = new OrchidClient({
      fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(hostile.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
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
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAvailableStacksOnPrem({ subscriptionId: "sub" })).rejects.toThrow(
      "HTTP 401"
    );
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
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin next links", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.nextPage("https://evil.test/steal")).rejects.toThrow(
      "URL origin mismatch"
    );
  });

  test("nextPage follows a same-origin pagination link", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const page = await client.nextPage<OperationCollection>(
      "https://management.azure.com/providers/Microsoft.Web/operations?page=2"
    );
    expect(page).toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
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

  test("get_available_stacks handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(stacksFixture));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_available_stacks");
    if (!tool) {
      throw new Error("get_available_stacks tool missing");
    }
    const result = await tool.handler({ osTypeSelected: "Windows" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(stacksFixture);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("osTypeSelected")).toBe("Windows");
  });

  test("list_operations handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_operations", { apiVersion: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_operations", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_available_stacks_on_prem requires a subscription ID", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_available_stacks_on_prem", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_available_stacks_on_prem", { subscriptionId: "sub-1" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Web/availableStacks"
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
