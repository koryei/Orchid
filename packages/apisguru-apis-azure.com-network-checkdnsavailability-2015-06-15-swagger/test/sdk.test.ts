import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const CHECK_PATH =
  "/subscriptions/sub-1/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability";
const AVAILABLE = { available: true };
const UNAVAILABLE = { available: false };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId === "CheckDnsNameAvailability")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability hits the documented path with api-version and domainNameLabel", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch, accessToken: "token-value", subscriptionId: "sub-1" });
    const result = await client.checkDnsNameAvailability({
      location: "westus",
      domainNameLabel: "mysite",
    });
    expect(result).toEqual(AVAILABLE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CHECK_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(url.searchParams.get("domainNameLabel")).toBe("mysite");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("checkDnsNameAvailability omits domainNameLabel when not supplied and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(UNAVAILABLE));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const result = await client.checkDnsNameAvailability({ location: "eastus", apiVersion: "2019-06-01" });
    expect(result).toEqual(UNAVAILABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/locations/eastus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(url.searchParams.has("domainNameLabel")).toBe(false);
  });

  test("checkDnsNameAvailability requires a subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = createClient({ fetch });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects an invalid domainNameLabel before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    await expect(
      client.checkDnsNameAvailability({ location: "westus", domainNameLabel: "Bad_Label" })
    ).rejects.toThrow("Invalid domainNameLabel");
    expect(calls).toHaveLength(0);
  });

  test("supports a custom base URL and extra headers without Authorization", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      subscriptionId: "sub-9",
      headers: { "x-ms-client-request-id": "abc" },
    });
    await client.checkDnsNameAvailability({ location: "westus" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(CHECK_PATH.replace("sub-1", "sub-9"));
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(AVAILABLE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).resolves.toEqual(AVAILABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.checkDnsNameAvailability({ location: "westus" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 3 });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({ location: "westus" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/x").origin).toBe("https://example.test");
    expect(client.buildUrl("https://evil.test/x").origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", headers: { "x-bad": "a\r\nb" } });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in location and subscriptionId parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    await expect(client.checkDnsNameAvailability({ location: "../secrets" })).rejects.toThrow(
      "Invalid path parameter location"
    );
    await expect(
      client.checkDnsNameAvailability({ location: "westus", subscriptionId: "../secrets" })
    ).rejects.toThrow("Invalid path parameter subscriptionId");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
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
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({ location: "westus", domainNameLabel: "mysite" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(AVAILABLE));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("domainNameLabel")).toBe("mysite");
  });

  test("check_dns_name_availability rejects an invalid domainNameLabel without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABLE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("check_dns_name_availability", {
      location: "westus",
      domainNameLabel: "Bad_Label",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("check_dns_name_availability", { location: "westus" });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("check_dns_name_availability reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const failure = await server.callTool("check_dns_name_availability", { location: "westus" });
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
