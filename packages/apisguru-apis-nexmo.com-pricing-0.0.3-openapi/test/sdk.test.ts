import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PricingApiError, PricingClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): PricingClient {
  return new PricingClient({
    baseUrl: "https://rest.nexmo.com/account",
    apiKey: "test-key",
    apiSecret: "test-secret",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

function searchParams(url: string): URLSearchParams {
  return new URL(url).searchParams;
}

describe("PricingClient", () => {
  test("retrievePricingAllCountries issues an authenticated GET on the full pricing path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { count: "1", countries: [{ countryName: "Canada", dialingPrefix: "1" }] })
    );
    const client = makeClient(fetch);
    const result = await client.retrievePricingAllCountries("sms");
    expect(result.count).toBe("1");
    expect(result.countries?.[0]?.countryName).toBe("Canada");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.startsWith("https://rest.nexmo.com/account/get-full-pricing/outbound/sms?")).toBe(true);
    expect(searchParams(calls[0]?.url ?? "").get("api_key")).toBe("test-key");
    expect(searchParams(calls[0]?.url ?? "").get("api_secret")).toBe("test-secret");
  });

  test("retrievePrefixPricing forwards the dialing prefix as a query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { count: "0", countries: [] }));
    const client = makeClient(fetch);
    await client.retrievePrefixPricing("voice", "44");
    const params = searchParams(calls[0]?.url ?? "");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/account/get-prefix-pricing/outbound/voice");
    expect(params.get("prefix")).toBe("44");
    expect(params.get("api_key")).toBe("test-key");
  });

  test("retrievePricingCountry forwards the country code and returns the country payload", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        countryCode: "CA",
        countryName: "Canada",
        currency: "EUR",
        defaultPrice: "0.00620000",
        networks: [{ networkName: "Keewaytinook Okimakanak", price: "0.00590000", type: "mobile" }],
      })
    );
    const client = makeClient(fetch);
    const result = await client.retrievePricingCountry("sms-transit", "CA");
    expect(result.countryCode).toBe("CA");
    expect(result.networks?.[0]?.type).toBe("mobile");
    expect(searchParams(calls[0]?.url ?? "").get("country")).toBe("CA");
  });

  test("caller supplied credentials override the client defaults", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.retrievePricingCountry("sms", "US", { api_key: "override-key" });
    const params = searchParams(calls[0]?.url ?? "");
    expect(params.get("api_key")).toBe("override-key");
    expect(params.get("api_secret")).toBe("test-secret");
  });

  test("getCredentials is resolved for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new PricingClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { apiKey: `key-${counter}`, apiSecret: `secret-${counter}` };
      },
    });
    await client.retrievePricingAllCountries("sms");
    await client.retrievePricingAllCountries("sms");
    expect(searchParams(calls[0]?.url ?? "").get("api_key")).toBe("key-1");
    expect(searchParams(calls[1]?.url ?? "").get("api_key")).toBe("key-2");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { count: "2" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.retrievePricingAllCountries("sms");
    expect(result.count).toBe("2");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { countryCode: "CA" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.retrievePricingCountry("sms", "CA");
    expect(result.countryCode).toBe("CA");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a PricingApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { type: "BAD_REQUEST", error_title: "Bad Request", invalid_parameters: { parameter: "country" } })
    );
    const client = makeClient(fetch);
    const err = await client.retrievePricingCountry("sms", "ZZ").catch((caught: unknown) => caught);
    expect(err instanceof PricingApiError).toBe(true);
    const apiError = err as PricingApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.asBadRequest()?.error_title).toBe("Bad Request");
  });

  test("exposes the 401 payload through asUnauthorized", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(401, { code: "401", currency: "EUR", "error-code-label": "authentication failed" })
    );
    const client = makeClient(fetch);
    const err = (await client.retrievePricingAllCountries("sms").catch((caught: unknown) => caught)) as PricingApiError;
    expect(err.status).toBe(401);
    expect(err.asUnauthorized()?.["error-code-label"]).toBe("authentication failed");
    expect(err.asBadRequest()).toBeUndefined();
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new PricingClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.retrievePricingAllCountries("sms")).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://rest.nexmo.com/account",
      "/get-pricing/outbound/{type}",
      { type: "sms" },
      { country: "CA", prefix: undefined }
    );
    expect(url).toBe("https://rest.nexmo.com/account/get-pricing/outbound/sms?country=CA");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://rest.nexmo.com/account", "/get-pricing/outbound/{type}", { type: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/get-pricing/outbound/{type}")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://rest.nexmo.com/account", "/get-pricing/outbound/{type}")).toThrow(
      "Missing required path parameter: type"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://rest.nexmo.com/account", "/get-full-pricing/outbound/{type}", { type: "sms" }, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("retrieve_pricing_all_countries handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { count: "243" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("retrieve_pricing_all_countries", { type: "sms" }, client);
    expect(result).toEqual({ count: "243" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/account/get-full-pricing/outbound/sms");
  });

  test("retrieve_prefix_pricing handler forwards the numeric prefix", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { count: "1", countries: [] }));
    const client = makeClient(fetch);
    await callMcpTool("retrieve_prefix_pricing", { type: "voice", prefix: "1" }, client);
    expect(searchParams(calls[0]?.url ?? "").get("prefix")).toBe("1");
  });

  test("retrieve_pricing_country handler validates the country code", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { countryCode: "CA" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("retrieve_pricing_country", { type: "sms", country: "CA" }, client);
    expect(result).toEqual({ countryCode: "CA" });
    expect(searchParams(calls[0]?.url ?? "").get("country")).toBe("CA");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("retrieve_pricing_country");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ type: "sms" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ type: "sms", country: "CAN" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ type: "fax", country: "CA" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ type: "sms", country: "CA", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ type: "sms", country: "CA" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });

  test("package resolves under the expected packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-nexmo.com-pricing-0.0.3-openapi", "test"))
    ).toBe(true);
  });
});
