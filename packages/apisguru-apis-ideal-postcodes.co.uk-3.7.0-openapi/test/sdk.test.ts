import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

function success<T>(result: T): { code: number; message: string; result: T } {
  return { code: 2000, message: "Success", result };
}

const OPENAPI_OPERATIONS = [
  "GET /addresses",
  "GET /autocomplete/addresses",
  "GET /autocomplete/addresses/{address}/gbr",
  "GET /autocomplete/addresses/{address}/usa",
  "POST /cleanse/addresses",
  "GET /emails",
  "GET /keys/{key}",
  "GET /keys/{key}/configs",
  "POST /keys/{key}/configs",
  "DELETE /keys/{key}/configs/{config}",
  "GET /keys/{key}/configs/{config}",
  "POST /keys/{key}/configs/{config}",
  "GET /keys/{key}/details",
  "GET /keys/{key}/licensees",
  "POST /keys/{key}/licensees",
  "DELETE /keys/{key}/licensees/{licensee}",
  "GET /keys/{key}/licensees/{licensee}",
  "PUT /keys/{key}/licensees/{licensee}",
  "GET /keys/{key}/lookups",
  "GET /keys/{key}/usage",
  "GET /phone_numbers",
  "GET /places",
  "GET /places/${place}",
  "GET /postcodes/{postcode}",
  "GET /udprn/{udprn}",
  "GET /umprn/{umprn}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...keys].sort()).toEqual([...OPENAPI_OPERATIONS].sort());
    expect(new Set(keys).size).toBe(OPENAPI_OPERATIONS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postcodes fills path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(success([])));
    const client = new OrchidClient({ fetch, apiKey: "ak_test" });
    const response = await client.postcodes({ postcode: "SW1A2AA", page: 0, filter: "line_1" });
    expect(response.result).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/postcodes/SW1A2AA");
    expect(url.searchParams.get("api_key")).toBe("ak_test");
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("filter")).toBe("line_1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("addressSearch forwards every filter and bias", async () => {
    const { fetch, calls } = mockFetch(() => json(success({ hits: [], total: 0, limit: 10, page: 0 })));
    const client = createClient({ fetch });
    await client.addressSearch({
      apiKey: "ak_test",
      query: "10 downing",
      postcode: "SW1A 2AA",
      biasPostcodeArea: "SW",
      uprn: 100,
      lon: -0.12,
      lat: 51.5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/addresses");
    expect(url.searchParams.get("query")).toBe("10 downing");
    expect(url.searchParams.get("postcode")).toBe("SW1A 2AA");
    expect(url.searchParams.get("bias_postcode_area")).toBe("SW");
    expect(url.searchParams.get("uprn")).toBe("100");
    expect(url.searchParams.get("lon")).toBe("-0.12");
    expect(url.searchParams.get("lat")).toBe("51.5");
  });

  test("addressCleanse posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json(success({ confidence: 1 })));
    const client = new OrchidClient({ fetch, apiKey: "ak_test" });
    const response = await client.addressCleanse({ query: "10 downing street sw1a" });
    expect(response.code).toBe(2000);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "10 downing street sw1a" });
  });

  test("resolveAddressUsa encodes the address id in the path", async () => {
    const { fetch, calls } = mockFetch(() => json(success({ id: "usps_1" })));
    const client = new OrchidClient({ fetch });
    await client.resolveAddressUsa({ address: "usps_Z222446599|1||1101" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/autocomplete/addresses/usps_Z222446599%7C1%7C%7C1101/usa");
  });

  test("keyLogs returns raw CSV text", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("2015-02-21T16:05:22.991Z,82.85.128.18,SW12AA\n", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const csv = await client.keyLogs({ key: "iddqd", start: 1, end: 2 });
    expect(csv).toContain("SW12AA");
    expect(calls[0]?.headers.get("Accept")).toBe("text/csv, application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("start")).toBe("1");
    expect(url.searchParams.get("end")).toBe("2");
  });

  test("createLicensee posts the editable body and user token", async () => {
    const { fetch, calls } = mockFetch(() => json(success({ id: "1", key: "sl_x" })));
    const client = new OrchidClient({ fetch });
    await client.createLicensee({
      key: "ak_test",
      userToken: "uk_token",
      body: { name: "Qwerty Widgets", postcode: "ID1 1QD", whitelist: ["https://example.com"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/keys/ak_test/licensees");
    expect(url.searchParams.get("user_token")).toBe("uk_token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "Qwerty Widgets",
      postcode: "ID1 1QD",
      whitelist: ["https://example.com"],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(success([]))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.udprn({ udprn: "0" });
    expect(response.code).toBe(2000);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.umprn({ umprn: "0" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 4010, message: "Invalid Key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.keyAvailability({ key: "nope" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.emailValidation({ query: "foo@domain.com" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.findPlace({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/places")).toThrow("Unsupported protocol");
    const headerClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(headerClient.findPlace()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...keys].sort()).toEqual([...OPENAPI_OPERATIONS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("postcodes handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(success([{ line_1: "10 Downing Street" }])));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "postcodes");
    if (!tool) {
      throw new Error("postcodes tool missing");
    }
    const result = await tool.handler({ postcode: "SW1A2AA" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("10 Downing Street");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/postcodes/SW1A2AA");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 4010, message: "Invalid Key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("key_availability", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("key_availability", { key: "nope" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("routes tools through the server and rejects unknown tools", async () => {
    const { fetch, calls } = mockFetch(() => json(success({})));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(OPENAPI_OPERATIONS.length);
    const result = await server.callTool("resolve_place", { place: "geonames_5353" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/places/geonames_5353");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("licensee update tool maps editable fields onto the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(success({ id: "1", key: "sl_x" })));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_licensee", {
      key: "ak_test",
      licensee: "sl_x",
      name: "Renamed",
      dailyLimit: 100,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Renamed", daily: { limit: 100 } });
  });
});
