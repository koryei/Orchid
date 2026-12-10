import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Usage,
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

const USAGE: Usage = {
  currentValue: 8,
  id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks",
  limit: 50,
  name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
  unit: "Count",
};

const USAGES_PAGE: UsagesListResult = { value: [USAGE] };

const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${USAGES_PATH}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Usages_List");
  });
});

describe("OrchidClient", () => {
  test("usagesList hits the usages path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAGE));
    const client = new OrchidClient({ fetch });
    const result = await client.usagesList({ subscriptionId: "subid", location: "westus" });
    expect(result).toEqual(USAGES_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes a spaced location and the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAGE));
    const client = createClient({ fetch });
    await client.usagesList({ subscriptionId: "sub id", location: "West US" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/locations/West%20US/usages"
    );
  });

  test("sends the bearer token and honours a custom api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.usagesList({ subscriptionId: "sub", location: "westus", apiVersion: "2019-01-01" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("usagesListAll follows nextLink pages", async () => {
    const second: Usage = { ...USAGE, currentValue: 3, name: { value: "LoadBalancers" } };
    const nextLink = "https://management.azure.com/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages?page=2";
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [USAGE], nextLink }) : json({ value: [second] })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.usagesListAll({ subscriptionId: "subid", location: "westus" });
    expect(all).toHaveLength(2);
    expect(all[1]?.name.value).toBe("LoadBalancers");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(USAGES_PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.usagesList({ subscriptionId: "sub", location: "westus" })).resolves.toEqual(
      USAGES_PAGE
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usagesList({ subscriptionId: "sub", location: "westus" }).catch(
      (err: unknown) => err
    );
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
    await expect(client.usagesList({ subscriptionId: "sub", location: "westus" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usagesList({ subscriptionId: "sub", location: "westus" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, invalid locations and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/usages")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.usagesList({ subscriptionId: "", location: "westus" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpClient.usagesList({ subscriptionId: "sub", location: "west/us" })).toThrow(
      "Invalid location"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(USAGES_PAGE));
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1" });
    await expect(client.usagesList({ subscriptionId: "sub", location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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
      client.usagesList({ subscriptionId: "sub", location: "westus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes a tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(`GET ${USAGES_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(USAGES_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(USAGES_PAGE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("usages_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("usages_list", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("usages_list", { subscriptionId: "s", location: "westus" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("usages_list_all returns the flattened usage array and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(USAGES_PAGE)).fetch }));
    const ok = await server.callTool("usages_list_all", { subscriptionId: "sub", location: "westus" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify([USAGE]));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });

  test("rejects locations that violate the OpenAPI pattern", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(USAGES_PAGE)).fetch }));
    const result = await server.callTool("usages_list", { subscriptionId: "sub", location: "west/us" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
