import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LookupsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  FetchPhoneNumberInput,
  MCP_TOOLS,
  createFetchPhoneNumberTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
}

const SAMPLE = {
  add_ons: null,
  caller_name: null,
  carrier: {
    mobile_country_code: "310",
    mobile_network_code: "004",
    name: "Verizon",
    type: "mobile",
    error_code: null,
  },
  country_code: "US",
  national_format: "(415) 555-2671",
  phone_number: "+14155552671",
  url: "https://lookups.twilio.com/v1/PhoneNumbers/+14155552671",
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /v1/PhoneNumbers/{PhoneNumber}", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/v1/PhoneNumbers/{PhoneNumber}");
    expect(endpoint?.operationId).toBe("FetchPhoneNumber");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "GET" && entry.path === "/v1/PhoneNumbers/{PhoneNumber}",
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("fetch_phone_number")?.operationId).toBe("FetchPhoneNumber");
  });
});

describe("LookupsClient", () => {
  test("encodes the phone number path segment and passes query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchPhoneNumber({
      phoneNumber: "+14155552671",
      countryCode: "US",
      type: ["carrier", "caller-name"],
    });

    expect(result.country_code).toBe("US");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://lookups.twilio.com");
    expect(url.pathname).toBe("/v1/PhoneNumbers/%2B14155552671");
    expect(url.searchParams.get("CountryCode")).toBe("US");
    expect(url.searchParams.getAll("Type")).toEqual(["carrier", "caller-name"]);
  });

  test("parses carrier, national format and url from the response", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new LookupsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.fetchPhoneNumber({ phoneNumber: "+14155552671" });

    expect(result.carrier?.name).toBe("Verizon");
    expect(result.national_format).toBe("(415) 555-2671");
    expect(result.url).toContain("lookups.twilio.com");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/v1/PhoneNumbers/");
  });

  test("sends HTTP basic auth from username and password", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, username: "AC123", password: "token" });
    await client.fetchPhoneNumber({ phoneNumber: "+14155552671" });

    expect(mock.calls[0]?.authorization).toBe(`Basic ${btoa("AC123:token")}`);
  });

  test("rejects CRLF injection in configured header values", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });

    await expect(client.fetchPhoneNumber({ phoneNumber: "+14155552671" })).rejects.toThrow(
      "Invalid CRLF sequence",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ code: 20429, message: "Too Many Requests" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchPhoneNumber({ phoneNumber: "+14155552671" });

    expect(result.phone_number).toBe("+14155552671");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.fetchPhoneNumber({ phoneNumber: "+14155552671" });

    expect(result.carrier?.type).toBe("mobile");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: 20404, message: "Not Found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchPhoneNumber({ phoneNumber: "+1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchPhoneNumber({ phoneNumber: "+14155552671" })).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  test("rejects an empty phone number before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.fetchPhoneNumber({ phoneNumber: "" })).rejects.toThrow(
      "phoneNumber is required",
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("fetch_phone_number handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createFetchPhoneNumberTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      phoneNumber: "+14155552671",
      type: ["carrier"],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.country_code).toBe("US");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.getAll("Type")).toEqual(["carrier"]);
  });

  test("fetch_phone_number schema rejects an empty phone number", () => {
    const parsed = FetchPhoneNumberInput.safeParse({ phoneNumber: "" });
    expect(parsed.success).toBe(false);
  });

  test("fetch_phone_number schema rejects unknown properties", () => {
    const parsed = FetchPhoneNumberInput.safeParse({ phoneNumber: "+1", unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("fetch_phone_number schema rejects unknown lookup types", () => {
    const parsed = FetchPhoneNumberInput.safeParse({ phoneNumber: "+1", type: ["fraud"] });
    expect(parsed.success).toBe(false);
  });
});
