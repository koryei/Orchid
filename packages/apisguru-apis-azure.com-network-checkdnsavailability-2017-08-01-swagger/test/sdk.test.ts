import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkDnsClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
} from "../src/client.js";
import {
  CheckDnsNameAvailabilityInput,
  MCP_TOOLS,
  createCheckDnsNameAvailabilityTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover the CheckDnsNameAvailability operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe(PATH);
    expect(endpoint?.operationId).toBe("CheckDnsNameAvailability");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === PATH);
    expect(tool).toBeDefined();
    expect(tool?.operationId).toBe("CheckDnsNameAvailability");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("check_dns_name_availability")?.path).toBe(PATH);
  });
});

describe("NetworkDnsClient", () => {
  test("builds the subscription/location path and query parameters", async () => {
    const mock = makeFetch([jsonResponse({ available: false })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "subid",
      location: "westus",
      domainNameLabel: "testdns",
    });

    expect(result.available).toBe(false);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
  });

  test("honours a custom base url and api version", async () => {
    const mock = makeFetch([jsonResponse({ available: true })]);
    const client = new NetworkDnsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
      apiVersion: "2020-01-01",
    });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "abc",
      location: "eastus",
      domainNameLabel: "mydns",
    });

    expect(result.available).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends an Authorization header from a bearer token", async () => {
    const mock = makeFetch([jsonResponse({ available: false })]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "token-123" });
    await client.checkDnsNameAvailability({
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "dns1",
    });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("shares a single in-flight token refresh between concurrent calls", async () => {
    const mock = makeFetch([jsonResponse({ available: false }), jsonResponse({ available: true })]);
    let refreshes = 0;
    const options: ClientOptions = {
      fetch: mock.fetch,
      tokenProvider: async () => {
        refreshes++;
        return `token-${refreshes}`;
      },
    };
    const client = createClient(options);
    const results = await Promise.all([
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "a1" }),
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "b2" }),
    ]);

    expect(refreshes).toBe(1);
    expect(results.length).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ available: false }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "dns",
    });

    expect(result.available).toBe(false);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ available: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "dns",
    });

    expect(result.available).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "dns" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "dns" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing path parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ available: false })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "", location: "westus", domainNameLabel: "dns" })
    ).rejects.toThrow("subscriptionId is required");
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "  ", domainNameLabel: "dns" })
    ).rejects.toThrow("location is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection attempt", async () => {
    const mock = makeFetch([jsonResponse({ available: false })]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "bad\r\nvalue" });

    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus", domainNameLabel: "dns" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("check_dns_name_availability handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ available: false })]);
    const tool = createCheckDnsNameAvailabilityTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "subid",
      location: "westus",
      domainNameLabel: "testdns",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.available).toBe(false);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
  });

  test("schema rejects an empty subscription id", () => {
    const parsed = CheckDnsNameAvailabilityInput.safeParse({
      subscriptionId: "",
      location: "westus",
      domainNameLabel: "dns",
    });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects a malformed domain name label", () => {
    const parsed = CheckDnsNameAvailabilityInput.safeParse({
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "-bad-",
    });
    expect(parsed.success).toBe(false);
  });

  test("schema rejects unknown properties", () => {
    const parsed = CheckDnsNameAvailabilityInput.safeParse({
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "dns",
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});
