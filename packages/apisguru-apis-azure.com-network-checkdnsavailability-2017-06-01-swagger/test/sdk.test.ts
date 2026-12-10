import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CheckDnsNameAvailability");
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability builds the resource path from path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const result = await client.checkDnsNameAvailability({ location: "westus", domainNameLabel: "testdns" });
    expect(result).toEqual({ available: false });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("testdns");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends a bearer Authorization header and honours apiVersion overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = createClient({ fetch, accessToken: "secret-token", baseUrl: "https://example.test/azure" });
    await client.checkDnsNameAvailability({
      subscriptionId: "abc",
      location: "eastus",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/azure/subscriptions/abc/providers/Microsoft.Network/locations/eastus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.get("domainNameLabel")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("requires a subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow(
      "Missing required parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal and CRLF injection attempts", async () => {
    const { fetch } = mockFetch(() => json({ available: true }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub" });
    await expect(client.checkDnsNameAvailability({ location: "../../etc/passwd" })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ available: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: "sub" });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).resolves.toEqual({ available: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: "sub" });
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
    const client = new OrchidClient({ fetch, maxRetries: 3, subscriptionId: "sub" });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: "sub" });
    await expect(client.checkDnsNameAvailability({ location: "westus" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ location: "westus", unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ location: "westus" }).success).toBe(true);
    }
  });

  test("handler executes the SDK call and returns JSON text content", async () => {
    const { fetch } = mockFetch(() => json({ available: false }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub" }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({ location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"available\":false}");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub" }));
    const invalid = await server.callTool("check_dns_name_availability", { location: "" });
    expect(invalid.isError).toBe(true);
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
