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

const ENDPOINT =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${ENDPOINT}`]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkDnsNameAvailability builds the path and query and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "sub-1",
      location: "westus",
      domainNameLabel: "my-domain",
    });
    expect(result).toEqual({ available: true });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/locations/westus/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("domainNameLabel")).toBe("my-domain");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path segments and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ available: false }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    const result = await client.checkDnsNameAvailability({
      subscriptionId: "sub/with space",
      location: "east us",
      apiVersion: "2020-01-01",
    });
    expect(result.available).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/root/subscriptions/sub%2Fwith%20space/providers/Microsoft.Network/locations/east%20us/CheckDnsNameAvailability"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.searchParams.has("domainNameLabel")).toBe(false);
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "", location: "westus" })
    ).rejects.toThrow("Path parameter must not be empty");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ available: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus" })
    ).resolves.toEqual({ available: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .checkDnsNameAvailability({ subscriptionId: "s", location: "westus" })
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
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkDnsNameAvailability({ subscriptionId: "s", location: "westus" })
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
        { subscriptionId: "s", location: "westus" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ENDPOINT)).toThrow("Unsupported protocol");

    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(
      injected.checkDnsNameAvailability({ subscriptionId: "s", location: "westus" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${ENDPOINT}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("check_dns_name_availability handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ available: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "check_dns_name_availability");
    if (!tool) {
      throw new Error("check_dns_name_availability tool missing");
    }
    const result = await tool.handler({ subscriptionId: "s", location: "westus" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"available\":true}");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_dns_name_availability", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const badLabel = await server.callTool("check_dns_name_availability", {
      subscriptionId: "s",
      location: "westus",
      domainNameLabel: "-bad-",
    });
    expect(badLabel.isError).toBe(true);
    const failure = await server.callTool("check_dns_name_availability", {
      subscriptionId: "s",
      location: "westus",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-azure.com-network-checkdnsavailability-2017-03-01-swagger");
  });
});
