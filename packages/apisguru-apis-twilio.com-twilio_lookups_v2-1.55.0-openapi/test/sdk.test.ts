import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LookupsClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const samplePhoneNumber = {
  calling_country_code: "1",
  country_code: "US",
  phone_number: "+15108675310",
  national_format: "(510) 867-5310",
  valid: true,
  validation_errors: [],
  url: "https://lookups.twilio.com/v2/PhoneNumbers/+15108675310",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v2/PhoneNumbers/{PhoneNumber}",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("FetchPhoneNumber");
  });
});

describe("LookupsClient", () => {
  test("fetchPhoneNumber hits the phone number path with basic auth", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePhoneNumber));
    const client = new LookupsClient({ fetch, username: "AC123", password: "token" });
    const result = await client.fetchPhoneNumber("+15108675310");
    expect(result.valid).toBe(true);
    expect(result.national_format).toBe("(510) 867-5310");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://lookups.twilio.com/v2/PhoneNumbers/%2B15108675310");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:token")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fetchPhoneNumber forwards every optional query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePhoneNumber));
    const client = createClient({ fetch });
    await client.fetchPhoneNumber("5108675310", {
      countryCode: "US",
      fields: ["validation", "caller_name"],
      firstName: "Ada",
      lastName: "Lovelace",
      addressLine1: "1 Main St",
      addressLine2: "Apt 2",
      city: "Oakland",
      state: "CA",
      postalCode: "94601",
      addressCountryCode: "US",
      nationalId: "123-45-6789",
      dateOfBirth: "19900101",
      lastVerifiedDate: "2024-01-31",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/PhoneNumbers/5108675310");
    expect(url.searchParams.get("Fields")).toBe("validation,caller_name");
    expect(url.searchParams.get("CountryCode")).toBe("US");
    expect(url.searchParams.get("FirstName")).toBe("Ada");
    expect(url.searchParams.get("LastName")).toBe("Lovelace");
    expect(url.searchParams.get("AddressLine1")).toBe("1 Main St");
    expect(url.searchParams.get("AddressLine2")).toBe("Apt 2");
    expect(url.searchParams.get("City")).toBe("Oakland");
    expect(url.searchParams.get("State")).toBe("CA");
    expect(url.searchParams.get("PostalCode")).toBe("94601");
    expect(url.searchParams.get("AddressCountryCode")).toBe("US");
    expect(url.searchParams.get("NationalId")).toBe("123-45-6789");
    expect(url.searchParams.get("DateOfBirth")).toBe("19900101");
    expect(url.searchParams.get("LastVerifiedDate")).toBe("2024-01-31");
  });

  test("omits empty query parameters and accepts a string Fields value", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePhoneNumber));
    const client = new LookupsClient({ fetch });
    await client.fetchPhoneNumber("+15108675310", { fields: "validation", city: "  " });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Fields")).toBe("validation");
    expect(url.searchParams.has("City")).toBe(false);
    expect([...url.searchParams.keys()]).toEqual(["Fields"]);
  });

  test("rejects path traversal, invalid numbers, country codes and dates", async () => {
    const client = new LookupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.fetchPhoneNumber("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.fetchPhoneNumber("")).rejects.toThrow("Invalid phone number");
    await expect(client.fetchPhoneNumber("+1 510", { countryCode: "USA" })).rejects.toThrow(
      "Invalid country code"
    );
    await expect(
      client.fetchPhoneNumber("+15108675310", { lastVerifiedDate: "yesterday" })
    ).rejects.toThrow("Invalid last verified date");
    expect(() => client.buildUrl("/v2/PhoneNumbers/{PhoneNumber}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new LookupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new LookupsClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v2/PhoneNumbers/{PhoneNumber}", { PhoneNumber: "+15551234567" }).toString()).toBe(
      "https://example.test/api/v2/PhoneNumbers/%2B15551234567"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(samplePhoneNumber)
    );
    const client = new LookupsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchPhoneNumber("+15108675310")).resolves.toEqual(samplePhoneNumber);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new LookupsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchPhoneNumber("+15108675310").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 20404, message: "not found" }, 404));
    const client = new LookupsClient({ fetch, maxRetries: 3 });
    await expect(client.fetchPhoneNumber("+15108675310")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new LookupsClient({ fetch, maxRetries: 0 });
    await expect(client.fetchPhoneNumber("+15108675310")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new LookupsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.fetchPhoneNumber("+15108675310", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new LookupsClient({
      fetch: mockFetch(() => json(samplePhoneNumber)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.fetchPhoneNumber("+15108675310")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_phone_number handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePhoneNumber));
    const tools = createMcpTools(new LookupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_phone_number");
    if (!tool) {
      throw new Error("fetch_phone_number tool missing");
    }
    const result = await tool.handler({ PhoneNumber: "+15108675310", Fields: ["validation"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").phone_number).toBe("+15108675310");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("Fields")).toBe("validation");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 20003, message: "auth" }, 401));
    const server = createMcpServer(new LookupsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("fetch_phone_number", { PhoneNumber: "a/b" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("fetch_phone_number", { PhoneNumber: "+15108675310" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new LookupsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-twilio.com-twilio_lookups_v2-1.55.0-openapi");
    expect(server.version).toBe("1.55.0");
  });
});
