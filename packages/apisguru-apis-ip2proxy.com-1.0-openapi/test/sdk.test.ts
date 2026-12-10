import { describe, expect, test } from "bun:test";
import { ApiError, Ip2ProxyClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, ProxyLookupInput, createProxyLookupTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  response: "OK",
  countryCode: "US",
  countryName: "United States of America",
  regionName: "California",
  cityName: "San Francisco",
  isp: "Cloudflare, Inc.",
  domain: "cloudflare.com",
  usageType: "DCH",
  asn: "13335",
  as: "AS13335 Cloudflare, Inc.",
  lastSeen: "12",
  proxyType: "VPN",
  isProxy: "YES",
  threat: "-",
  provider: "Cloudflare",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=UTF-8" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("lookup_proxy")?.path).toBe("/");
  });
});

describe("Ip2ProxyClient", () => {
  test("sends key, ip, package and format query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.lookup({
      key: "secret-key",
      ip: "8.8.8.8",
      package: "PX11",
      format: "json",
    });

    expect(result.isProxy).toBe("YES");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ip2proxy.com");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("package")).toBe("PX11");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("omits optional parameters when they are not provided", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new Ip2ProxyClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.lookup({ key: "k", ip: "1.1.1.1" });

    expect(result.proxyType).toBe("VPN");
    expect(result.provider).toBe("Cloudflare");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.has("package")).toBe(false);
    expect(url.searchParams.has("format")).toBe(false);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });

    expect(result.countryCode).toBe("US");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });

    expect(result.asn).toBe("13335");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.lookup({ key: "k", ip: "8.8.8.8" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("keeps a non-JSON body as the raw response field", async () => {
    const mock = makeFetch([rawResponse("INVALID IP ADDRESS")]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });
    expect(result.response).toBe("INVALID IP ADDRESS");
  });

  test("rejects a missing key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.lookup({ key: "", ip: "8.8.8.8" })).rejects.toThrow("key is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing ip before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.lookup({ key: "k", ip: "" })).rejects.toThrow("ip is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("lookup_proxy handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createProxyLookupTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ key: "k", ip: "8.8.8.8", package: "PX9" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.countryName).toBe("United States of America");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("package")).toBe("PX9");
  });

  test("lookup_proxy schema rejects an empty key", () => {
    const parsed = ProxyLookupInput.safeParse({ key: "", ip: "8.8.8.8" });
    expect(parsed.success).toBe(false);
  });

  test("lookup_proxy schema rejects unknown properties and invalid packages", () => {
    expect(ProxyLookupInput.safeParse({ key: "k", ip: "8.8.8.8", unexpected: true }).success).toBe(false);
    expect(ProxyLookupInput.safeParse({ key: "k", ip: "8.8.8.8", package: "PX12" }).success).toBe(false);
    expect(ProxyLookupInput.safeParse({ key: "k", ip: "8.8.8.8", format: "yaml" }).success).toBe(false);
  });
});
