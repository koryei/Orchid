import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CheckDnsNameAvailabilityClient,
  SDK_ENDPOINTS,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
const LOCATION = "westus";
const DOMAIN = "testdns";
const PATH = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/locations/${LOCATION}/CheckDnsNameAvailability`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CheckDnsNameAvailability");
  });
});

describe("CheckDnsNameAvailabilityClient", () => {
  test("targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false }));
    const client = new CheckDnsNameAvailabilityClient({ fetch, token: "secret-token" });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: DOMAIN,
    });
    expect(result).toEqual({ available: false });
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PATH);
    expect(url.searchParams.get("domainNameLabel")).toBe(DOMAIN);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch });
    await client.checkDnsNameAvailability({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: DOMAIN,
      apiVersion: "2020-01-01",
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("rejects a domainNameLabel that violates the documented pattern", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = new CheckDnsNameAvailabilityClient({ fetch });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: "Bad_Domain",
      })
    ).rejects.toThrow("Invalid domainNameLabel");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ available: true })
    );
    const client = new CheckDnsNameAvailabilityClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: DOMAIN,
      })
    ).resolves.toEqual({ available: true });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new CheckDnsNameAvailabilityClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .checkDnsNameAvailability({ subscriptionId: SUBSCRIPTION, location: LOCATION, domainNameLabel: DOMAIN })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new CheckDnsNameAvailabilityClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.checkDnsNameAvailability({
        subscriptionId: "../secrets",
        location: LOCATION,
        domainNameLabel: DOMAIN,
      })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new CheckDnsNameAvailabilityClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.checkDnsNameAvailability({
        subscriptionId: SUBSCRIPTION,
        location: LOCATION,
        domainNameLabel: DOMAIN,
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new CheckDnsNameAvailabilityClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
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
    const { fetch, calls } = mockFetch(() => json({ available: false }));
    const tools = createMcpTools(new CheckDnsNameAvailabilityClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: DOMAIN,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"available\":false}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new CheckDnsNameAvailabilityClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: "INVALID",
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUBSCRIPTION,
      location: LOCATION,
      domainNameLabel: DOMAIN,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
