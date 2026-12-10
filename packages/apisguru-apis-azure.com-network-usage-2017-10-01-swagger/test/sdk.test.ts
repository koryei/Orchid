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
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
        operationId: "Usages_List",
      },
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId.length).toBeGreaterThan(0);
  });
});

describe("OrchidClient", () => {
  test("usagesList hits the usages path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const client = new OrchidClient({ fetch });
    const result = await client.usagesList({ subscriptionId: "subid", location: "westus" });
    expect(result).toEqual(USAGES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.usagesList({ subscriptionId: "sub id", location: "west-us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/locations/west-us/usages"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("honours an explicit api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const client = new OrchidClient({ fetch });
    await client.usagesList({ subscriptionId: "subid", location: "eastus", apiVersion: "2019-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(USAGES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.usagesList({ subscriptionId: "s", location: "westus" })).resolves.toEqual(USAGES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usagesList({ subscriptionId: "s", location: "westus" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.usagesList({ subscriptionId: "s", location: "westus" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usagesList({ subscriptionId: "s", location: "westus" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects invalid location, missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network/locations/westus/usages")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() => httpClient.usagesList({ subscriptionId: "", location: "westus" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpClient.usagesList({ subscriptionId: "s", location: "../etc" })).toThrow("Invalid location");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.usagesList({ subscriptionId: "s", location: "westus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(`${tool?.method} ${tool?.path}`).toBe(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages"
    );
    expect(tool?.operationId).toBe("Usages_List");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", location: "bad/loc" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "s", location: "westus" }).success).toBe(true);
  });

  test("usages_list handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USAGES));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("usages_list", { subscriptionId: "s", location: "westus" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(USAGES)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("usages_list");
    expect(server.name).toBe("apisguru-apis-azure.com-network-usage-2017-10-01-swagger");
  });
});
