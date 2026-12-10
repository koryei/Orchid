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

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const LOCATION = "westus";
const DOMAIN = "testdns";
const DNS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/CheckDnsNameAvailability`;
const PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const AVAILABLE: DnsNameAvailabilityResult = { available: true };
const UNAVAILABLE: DnsNameAvailabilityResult = { available: false };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe(PATH_TEMPLATE);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CheckDnsNameAvailability");
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(1);
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability hits the location path with query, api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN });
    expect(result).toEqual(AVAILABLE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(DNS_PATH);
    expect(calls[0]?.url.searchParams.get("domainNameLabel")).toBe(DOMAIN);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("returns available:false for a taken domain name", async () => {
    const { fetch } = mockFetch(() => json(UNAVAILABLE));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN });
    expect(result.available).toBe(false);
  });

  test("honours a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, apiVersion: "2018-02-01" });
    await client.checkDnsNameAvailability(
      { location: LOCATION, domainNameLabel: DOMAIN },
      { apiVersion: "2019-01-01" }
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("rejects a domainNameLabel that violates the documented pattern", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(
      client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: "-bad-" })
    ).rejects.toThrow("Invalid domainNameLabel");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(AVAILABLE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN })
    ).resolves.toEqual(AVAILABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(
      client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl(PATH_TEMPLATE, { subscriptionId: "../other", location: LOCATION })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(PATH_TEMPLATE, { subscriptionId: "a/b", location: LOCATION })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(PATH_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl(PATH_TEMPLATE, { subscriptionId: "", location: LOCATION })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability(
        { location: LOCATION, domainNameLabel: DOMAIN },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.checkDnsNameAvailability({ location: LOCATION, domainNameLabel: DOMAIN });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const tool = MCP_TOOLS[0];
    expect(`${tool?.method} ${tool?.path}`).toBe(`GET ${PATH_TEMPLATE}`);
    expect(tool?.operationId).toBe("CheckDnsNameAvailability");
  });

  test("check_dns_name_availability handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      location: LOCATION,
      domainNameLabel: DOMAIN,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE));
    expect(calls[0]?.url.pathname).toBe(DNS_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      domainNameLabel: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      domainNameLabel: DOMAIN,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-network-checkdnsavailability-2018-02-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
