import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type UsagesListResult,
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

const USAGES: UsagesListResult = {
  value: [
    {
      currentValue: 8,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks",
      limit: 50,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listUsages hits the templated path with api-version and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const client = new OrchidClient({ fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "westus" });
    expect(result).toEqual(USAGES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      accessToken: "token-value",
      baseUrl: "https://example.test/",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.listUsages({ subscriptionId: "s1", location: "eastus", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/s1/providers/Microsoft.Network/locations/eastus/usages");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(USAGES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" })
    ).resolves.toEqual(USAGES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listUsages({ subscriptionId: "subid", location: "westus" })
      .catch((err: unknown) => err);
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
    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listUsages({ subscriptionId: "subid", location: "westus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      safe.listUsages({ subscriptionId: "subid", location: "../admin" })
    ).rejects.toThrow("Invalid characters in path segment");
    await expect(safe.listUsages({ subscriptionId: "..", location: "westus" })).rejects.toThrow(
      "Invalid path segment"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(USAGES);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages"
    );
  });

  test("usages_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("usages_list", { subscriptionId: "subid", location: "westus" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
