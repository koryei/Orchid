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

const AVAILABLE_FALSE: DnsNameAvailabilityResult = { available: false };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
        operationId: "CheckDnsNameAvailability",
      },
    ]);
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability hits the spec path with api-version and domainNameLabel", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_FALSE));
    const client = new OrchidClient({ fetch });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "sub",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result).toEqual(AVAILABLE_FALSE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path segments and honours an explicit api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "sub id",
      location: "east us",
      domainNameLabel: "my-dns",
      apiVersion: "2018-12-01-preview",
    });
    expect(result).toEqual({ available: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/locations/east%20us/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-12-01-preview");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_FALSE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.checkDnsNameAvailability({
      subscriptionId: "sub",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("rejects an invalid domainNameLabel before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_FALSE));
    const client = new OrchidClient({ fetch });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: "sub",
        location: "westus",
        domainNameLabel: "Invalid_Label",
      })
    ).rejects.toThrow("Invalid domainNameLabel");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(AVAILABLE_FALSE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: "sub",
        location: "westus",
        domainNameLabel: "testdns",
      })
    ).resolves.toEqual(AVAILABLE_FALSE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability({
        subscriptionId: "sub",
        location: "westus",
        domainNameLabel: "testdns",
      })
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
      client.checkDnsNameAvailability({
        subscriptionId: "sub",
        location: "westus",
        domainNameLabel: "testdns",
      })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: "sub",
        location: "westus",
        domainNameLabel: "testdns",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols when building URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/1/CheckDnsNameAvailability")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient();
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: "",
        location: "westus",
        domainNameLabel: "testdns",
      })
    ).rejects.toThrow("Missing required path parameter");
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
        { subscriptionId: "sub", location: "westus", domainNameLabel: "testdns" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability"
    );
    expect(tool?.operationId).toBe("CheckDnsNameAvailability");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(typeof tool?.handler).toBe("function");
    expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("check_dns_name_availability handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE_FALSE));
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
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE_FALSE));
    expect(calls[0]?.method).toBe("GET");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
