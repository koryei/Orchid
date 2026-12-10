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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/Messaging/Countries",
      "GET /v1/Messaging/Countries/{IsoCountry}",
      "GET /v1/PhoneNumbers/Countries",
      "GET /v1/PhoneNumbers/Countries/{IsoCountry}",
      "GET /v1/Voice/Countries",
      "GET /v1/Voice/Countries/{IsoCountry}",
      "GET /v1/Voice/Numbers/{Number}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVoiceCountries hits the pricing host and forwards pagination", async () => {
    const payload = { countries: [{ country: "United States", iso_country: "US" }], meta: { page: 0 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listVoiceCountries({ pageSize: 25, page: 1, pageToken: "PA123" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://pricing.twilio.com");
    expect(url.pathname).toBe("/v1/Voice/Countries");
    expect(url.searchParams.get("PageSize")).toBe("25");
    expect(url.searchParams.get("Page")).toBe("1");
    expect(url.searchParams.get("PageToken")).toBe("PA123");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fetchMessagingCountry encodes the ISO country path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ country: "Germany", price_unit: "usd" }));
    const client = createClient({ fetch });
    const result = await client.fetchMessagingCountry("DE");
    expect(result.country).toBe("Germany");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/Messaging/Countries/DE");
  });

  test("fetchPhoneNumberCountry and fetchVoiceCountry target their own resources", async () => {
    const { fetch, calls } = mockFetch(() => json({ iso_country: "US", price_unit: "usd" }));
    const client = new OrchidClient({ fetch });
    await client.fetchPhoneNumberCountry("US");
    await client.fetchVoiceCountry("US");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/PhoneNumbers/Countries/US",
      "/v1/Voice/Countries/US",
    ]);
  });

  test("fetchVoiceNumber encodes the phone number and sends basic auth", async () => {
    const payload = { number: "+15108675310", country: "United States" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/api/",
      accountSid: "AC123",
      authToken: "secret",
    });
    const result = await client.fetchVoiceNumber("+15108675310");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/Voice/Numbers/%2B15108675310");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ countries: [{ iso_country: "US" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMessagingCountries()).resolves.toEqual({
      countries: [{ iso_country: "US" }],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVoiceCountries().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPhoneNumberCountries()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchVoiceCountry("US")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listVoiceCountries({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects empty path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Voice/Countries")).toThrow("Unsupported protocol");
    const same = new OrchidClient();
    expect(() => same.fetchVoiceCountry("")).toThrow("Missing required path parameter");
    expect(() => same.fetchVoiceNumber("")).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_voice_countries handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ countries: [{ iso_country: "US" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_voice_countries");
    if (!tool) {
      throw new Error("list_voice_countries tool missing");
    }
    const result = await tool.handler({ pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ countries: [{ iso_country: "US" }] }));
  });

  test("fetch_voice_number validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("fetch_voice_number", { number: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fetch_voice_number", { number: "+15108675310" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("fetch_messaging_country rejects non ISO country codes", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("fetch_messaging_country", { isoCountry: "USA" });
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
