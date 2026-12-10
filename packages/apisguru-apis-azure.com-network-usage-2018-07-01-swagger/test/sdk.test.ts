import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  USAGES_PATH,
  createClient,
  type FetchLike,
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

const SAMPLE_USAGES = {
  value: [
    {
      currentValue: 8,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/VirtualNetworks",
      limit: 50,
      name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
      unit: "Count",
    },
    {
      currentValue: 3,
      id: "/subscriptions/subid/providers/Microsoft.Network/locations/westus/usages/StaticPublicIPAddresses",
      limit: 20,
      name: { localizedValue: "Static Public IP Addresses", value: "StaticPublicIPAddresses" },
      unit: "Count",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${USAGES_PATH}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listUsages builds the templated path with encoded segments and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_USAGES));
    const client = new OrchidClient({ fetch });
    const result = await client.listUsages({ subscriptionId: "subid", location: "West US" });
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/West%20US/usages"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listUsages honours a custom base URL, api version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({
      fetch,
      baseUrl: "https://example.test/azure/",
      accessToken: "token-abc",
    });
    await client.listUsages({ subscriptionId: "s1", location: "eastus", apiVersion: "2020-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/azure/subscriptions/s1/providers/Microsoft.Network/locations/eastus/usages");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("listUsages returns an empty list when the response body is empty", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.listUsages({ subscriptionId: "s1", location: "westus" })).resolves.toEqual({
      value: [],
    });
  });

  test("listAllUsages follows nextLink pagination to exhaustion", async () => {
    const secondPage = {
      value: [{ currentValue: 1, limit: 10, name: { value: "RouteTables" }, unit: "Count" }],
    };
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json(secondPage)
        : json({ ...SAMPLE_USAGES, nextLink: "https://management.azure.com/next?page=2" })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllUsages({ subscriptionId: "s1", location: "westus" });
    expect(all).toHaveLength(3);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("listAllUsages rejects a cross-origin nextLink (SSRF guard)", async () => {
    const { fetch } = mockFetch(() => json({ value: [], nextLink: "https://evil.test/steal" }));
    const client = new OrchidClient({ fetch });
    await expect(client.listAllUsages({ subscriptionId: "s1", location: "westus" })).rejects.toThrow(
      "URL origin mismatch"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_USAGES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listUsages({ subscriptionId: "s1", location: "westus" });
    expect(result.value).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listUsages({ subscriptionId: "s1", location: "westus" })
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
    await expect(client.listUsages({ subscriptionId: "s1", location: "westus" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUsages({ subscriptionId: "s1", location: "westus" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.listUsages({ subscriptionId: "s1", location: "westus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.usagesPath("../admin", "westus")).toThrow("Invalid path parameter");
    expect(() => client.usagesPath("s1", "west/us")).toThrow("Invalid path parameter");
    expect(() => client.usagesPath("", "westus")).toThrow("Missing required path parameter");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/usages")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listUsages({ subscriptionId: "s1", location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.has(`GET ${USAGES_PATH}`)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("usages_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_USAGES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list");
    if (!tool) {
      throw new Error("usages_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(2);
    expect(calls).toHaveLength(1);
  });

  test("usages_list with all=true follows pagination", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.get("page") === "2"
        ? json({ value: [{ currentValue: 0, limit: 5, name: {}, unit: "Count" }] })
        : json({ ...SAMPLE_USAGES, nextLink: "https://management.azure.com/next?page=2" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("usages_list", {
      subscriptionId: "subid",
      location: "westus",
      all: true,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(3);
    expect(calls).toHaveLength(2);
  });

  test("usages_list_all handler returns every usage", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_USAGES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "usages_list_all");
    if (!tool) {
      throw new Error("usages_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", location: "West US" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(2);
  });

  test("invalid location input is rejected by the Zod schema", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_USAGES));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("usages_list", { subscriptionId: "subid", location: "bad/loc" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("location");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("usages_list", { subscriptionId: "subid", location: "westus" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
