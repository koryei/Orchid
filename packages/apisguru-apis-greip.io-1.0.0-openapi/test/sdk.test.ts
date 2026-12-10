import { describe, expect, test } from "bun:test";
import { ApiError, GreipClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  ValidatePhoneInput,
  createIpLookupTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  status: "success",
  data: {
    ip: "1.1.1.1",
    country: "United States",
    countryCode: "US",
    city: "San Francisco",
    timezone: "America/Los_Angeles",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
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
  test("SDK_ENDPOINTS and MCP_TOOLS cover every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const expected = [
      "/ASNLookup",
      "/BINLookup",
      "/BulkLookup",
      "/Country",
      "/GeoIP",
      "/IPLookup",
      "/badWords",
      "/validateEmail",
      "/validatePhone",
    ];
    for (const path of expected) {
      expect(SDK_ENDPOINTS.some((entry) => entry.method === "GET" && entry.path === path)).toBe(true);
      expect(MCP_TOOLS.some((tool) => tool.method === "GET" && tool.path === path)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("ip_lookup")?.path).toBe("/IPLookup");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("GreipClient", () => {
  test("sends query parameters for the IP lookup endpoint", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.ipLookup({ key: "secret-key", ip: "1.1.1.1", params: "currency", lang: "EN" });

    expect(result.data).toEqual(SAMPLE.data);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://gregeoip.com");
    expect(url.pathname).toBe("/IPLookup");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("ip")).toBe("1.1.1.1");
    expect(url.searchParams.get("params")).toBe("currency");
    expect(url.searchParams.get("lang")).toBe("EN");
    expect(url.searchParams.get("format")).toBeNull();
  });

  test("hits every documented path", async () => {
    const mock = makeFetch(Array.from({ length: 9 }, () => jsonResponse(SAMPLE)));
    const client = new GreipClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.asnLookup({ key: "k", asn: "15169" });
    await client.binLookup({ key: "k", bin: "489022" });
    await client.bulkLookup({ key: "k", ips: "1.1.1.1,2.2.2.2" });
    await client.country({ key: "k", CountryCode: "PS" });
    await client.geoIp({ key: "k" });
    await client.ipLookup({ key: "k", ip: "1.1.1.1" });
    await client.badWords({ key: "k", text: "clean text" });
    await client.validateEmail({ key: "k", email: "name@domain.com" });
    await client.validatePhone({ key: "k", phone: "1234567890", countryCode: "US" });

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/ASNLookup",
      "/BINLookup",
      "/BulkLookup",
      "/Country",
      "/GeoIP",
      "/IPLookup",
      "/badWords",
      "/validateEmail",
      "/validatePhone",
    ]);
    for (const call of mock.calls) {
      expect(new URL(call.url).origin).toBe("https://example.test");
    }
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.geoIp({ key: "k" });

    expect(result.status).toBe("success");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([jsonResponse({}, 503), jsonResponse({}, 503), jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.badWords({ key: "k", text: "hello" });

    expect(result.status).toBe("success");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.validateEmail({ key: "k", email: "x" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.country({ key: "k", CountryCode: "PS" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing required parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.validatePhone({ key: "k", phone: "", countryCode: "US" })).rejects.toThrow(
      "phone is required"
    );
    await expect(client.ipLookup({ key: "", ip: "1.1.1.1" })).rejects.toThrow("key is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header injection via CRLF in custom headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nB" } });

    await expect(client.geoIp({ key: "k" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP tool handlers", () => {
  test("ip_lookup handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createIpLookupTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ key: "k", ip: "8.8.8.8" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe("success");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/IPLookup");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
  });

  test("schemas reject empty values and unknown properties", () => {
    expect(ValidatePhoneInput.safeParse({ key: "k", phone: "1", countryCode: "" }).success).toBe(false);
    expect(ValidatePhoneInput.safeParse({ key: "k", phone: "1", countryCode: "US", extra: 1 }).success).toBe(false);
    expect(ValidatePhoneInput.safeParse({ key: "k", phone: "1", countryCode: "US" }).success).toBe(true);
  });
});
