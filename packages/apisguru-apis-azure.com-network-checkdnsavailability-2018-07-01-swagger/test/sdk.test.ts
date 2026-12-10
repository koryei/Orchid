import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CheckDnsAvailabilityClient,
  SDK_ENDPOINTS,
  createClient,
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
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CheckDnsAvailabilityClient", () => {
  test("checkDnsNameAvailability targets the management host with api-version and domainNameLabel", async () => {
    const payload = { available: false };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CheckDnsAvailabilityClient({ fetch, token: "secret-token" });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: SUBSCRIPTION,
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
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.body).toBeUndefined();
  });

  test("createClient honours a custom base URL and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test", apiVersion: "2019-01-01" });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: SUBSCRIPTION, location: "eastus", domainNameLabel: "abc" })
    ).resolves.toEqual({ available: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("rejects invalid domainNameLabel before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: SUBSCRIPTION, location: "westus", domainNameLabel: "Bad_Label" })
    ).rejects.toThrow("Invalid domainNameLabel");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ available: false })
    );
    const client = new CheckDnsAvailabilityClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: SUBSCRIPTION, location: "westus", domainNameLabel: "testdns" })
    ).resolves.toEqual({ available: false });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new CheckDnsAvailabilityClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .checkDnsNameAvailability({ subscriptionId: SUBSCRIPTION, location: "westus", domainNameLabel: "testdns" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.checkDnsNameAvailability({ subscriptionId: "..", location: "westus", domainNameLabel: "testdns" })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = createClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(
      malformed.checkDnsNameAvailability({ subscriptionId: SUBSCRIPTION, location: "westus", domainNameLabel: "testdns" })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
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
    const { fetch } = mockFetch(() => json({ available: true }));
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
    expect(result.content[0]?.text).toBe("{\"available\":true}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new CheckDnsAvailabilityClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", { location: "westus" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUBSCRIPTION,
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools fail and listTools returns the full catalogue", async () => {
    const server = createMcpServer(new CheckDnsAvailabilityClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("check_dns_name_availability");
    expect(server.name).toBe("apisguru-apis-azure.com-network-checkdnsavailability-2018-07-01-swagger");
  });
});
