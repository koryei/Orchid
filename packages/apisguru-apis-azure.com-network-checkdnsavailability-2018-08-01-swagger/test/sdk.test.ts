import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DnsNameAvailabilityResult,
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

const CHECK_DNS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${CHECK_DNS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability builds the Azure ARM path and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result: DnsNameAvailabilityResult = await client.checkDnsNameAvailability({
      subscriptionId: "subid",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result).toEqual({ available: false });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("honours a custom base URL and API version", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.checkDnsNameAvailability({
      subscriptionId: "s1",
      location: "eastus",
      domainNameLabel: "abc",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/arm/subscriptions/s1/providers/Microsoft.Network/locations/eastus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ available: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "abc" })
    ).resolves.toEqual({ available: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "abc" })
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
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "abc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "abc" })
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
      client.checkDnsNameAvailability(
        { subscriptionId: "s", location: "westus", domainNameLabel: "abc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() =>
      safe.buildUrl("/subscriptions/../../admin/providers/Microsoft.Network")
    ).not.toThrow();
    expect(() =>
      safe.checkDnsNameAvailability({
        subscriptionId: "../admin",
        location: "westus",
        domainNameLabel: "abc",
      })
    ).toThrow("Invalid subscriptionId path segment");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${CHECK_DNS_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check_dns_name_availability handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ available: false }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"available\":false}");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", {
      subscriptionId: "subid",
      location: "westus",
      domainNameLabel: "Invalid_Domain",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: "subid",
      location: "westus",
      domainNameLabel: "testdns",
    });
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
