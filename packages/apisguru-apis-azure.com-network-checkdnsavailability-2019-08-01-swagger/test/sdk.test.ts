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

const UNAVAILABLE: DnsNameAvailabilityResult = { available: false };
const AVAILABLE: DnsNameAvailabilityResult = { available: true };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CheckDnsNameAvailability");
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability builds the ARM path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(UNAVAILABLE));
    const client = new OrchidClient({ fetch });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "sub",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result).toEqual(UNAVAILABLE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path and query parameters and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "sub id",
      location: "east us",
      domainNameLabel: "my-dns",
      apiVersion: "2019-08-01",
    });
    expect(result.available).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/locations/east%20us/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("my-dns");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(UNAVAILABLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "testdns" })
    ).resolves.toEqual(UNAVAILABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "testdns" })
      .catch((err: unknown) => err);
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
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "testdns" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "testdns" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl(
        "/subscriptions/s/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
      )
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.checkDnsNameAvailability({ subscriptionId: "", location: "westus", domainNameLabel: "testdns" })
    ).toThrow("Missing required path parameter");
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
      client.checkDnsNameAvailability(
        { subscriptionId: "s", location: "westus", domainNameLabel: "testdns" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check_dns_name_availability handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const badLabel = await server.callTool("check_dns_name_availability", {
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "-nope-",
    });
    expect(badLabel.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools and errors on unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(UNAVAILABLE)).fetch }));
    const listed = server.listTools();
    expect(listed).toHaveLength(1);
    expect(listed[0]?.name).toBe("check_dns_name_availability");
    const ok = await server.callTool("check_dns_name_availability", {
      subscriptionId: "sub",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(UNAVAILABLE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
