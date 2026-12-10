import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CheckDnsAvailabilityClient,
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
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CheckDnsNameAvailability");
  });
});

describe("CheckDnsAvailabilityClient", () => {
  test("checkDnsNameAvailability targets the management host with api-version and query params", async () => {
    const payload: DnsNameAvailabilityResult = { available: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CheckDnsAvailabilityClient({ fetch, token: "secret-token" });
    const result = await client.checkDnsNameAvailability(SUBSCRIPTION, {
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability`
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createClient applies custom baseUrl and apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test/", apiVersion: "2099-01-01" });
    await client.checkDnsNameAvailability(SUBSCRIPTION, { location: "eastus", domainNameLabel: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith(`/subscriptions/${SUBSCRIPTION}`)).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ available: true })
    );
    const client = new CheckDnsAvailabilityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability(SUBSCRIPTION, { location: "westus", domainNameLabel: "testdns" })
    ).resolves.toEqual({ available: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CheckDnsAvailabilityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability(SUBSCRIPTION, { location: "westus", domainNameLabel: "testdns" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, invalid labels, malformed JSON and bad protocols", async () => {
    const traversal = new CheckDnsAvailabilityClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.checkDnsNameAvailability(SUBSCRIPTION, { location: "../secrets", domainNameLabel: "testdns" })
    ).rejects.toThrow("Path traversal segment rejected");
    await expect(
      traversal.checkDnsNameAvailability(SUBSCRIPTION, { location: "westus", domainNameLabel: "Bad_Label" })
    ).rejects.toThrow("Invalid domainNameLabel");
    await expect(
      traversal.checkDnsNameAvailability("", { location: "westus", domainNameLabel: "testdns" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = new CheckDnsAvailabilityClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.checkDnsNameAvailability(SUBSCRIPTION, { location: "westus", domainNameLabel: "testdns" })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new CheckDnsAvailabilityClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check_dns_name_availability handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ available: false }));
    const tools = createMcpTools(new CheckDnsAvailabilityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"available\":false}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new CheckDnsAvailabilityClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      domainNameLabel: "Invalid_Label",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("unknown tools fail without throwing", async () => {
    const server = createMcpServer(new CheckDnsAvailabilityClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
