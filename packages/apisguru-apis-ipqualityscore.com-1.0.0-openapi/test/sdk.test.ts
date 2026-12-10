import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IpQualityScoreClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  EmailValidationInput,
  MCP_TOOLS,
  PhoneValidationInput,
  UrlScanInput,
  createEmailValidationTool,
  createMaliciousUrlScannerTool,
  createPhoneValidationTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const EMAIL_SAMPLE = {
  success: true,
  message: "Success.",
  request_id: "8cib1Ircsadw3gB",
  valid: true,
  disposable: false,
  catch_all: true,
  deliverability: "high.",
  dns_valid: true,
  fraud_score: 1,
  overall_score: 2,
  recent_abuse: false,
  honeypot: false,
  leaked: false,
  sanitized_email: "example@example.com",
  smtp_score: 5,
  domain_age: { human: "9 years ago", iso: "2013-09-10T14:18:53-04:00", timestamp: 1378837133 },
};

const PHONE_SAMPLE = {
  success: true,
  message: "Success.",
  request_id: "8ctDi1gwuP",
  valid: true,
  formatted: "+3234232342",
  local_format: "(206) 456-3059",
  carrier: "ONVOY, LLC",
  line_type: "VOIP",
  VOIP: true,
  risky: true,
  fraud_score: 100,
  dialing_code: 1,
  country: "US",
  region: "WA",
  city: "SEATTLE",
  zip_code: "98104",
  timezone: "America/Los_Angeles",
};

const URL_SAMPLE = {
  success: true,
  message: "Success.",
  request_id: "4ZGSfWu9RDf3oH",
  unsafe: true,
  domain: "google.com",
  ip_address: "172.217.7.206",
  risk_score: 0,
  malware: false,
  phishing: false,
  spamming: false,
  suspicious: false,
  parking: false,
  adult: false,
  category: "Search Engine",
  status_code: 200,
  page_size: 68553,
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
    return queue.shift() ?? jsonResponse({ message: "unexpected call", success: false }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all three OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}",
        "GET /json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}",
        "GET /json/url/{YOUR_API_KEY_HERE}/{URL_HERE}",
      ].sort()
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("email_validation")?.path).toBe("/json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}");
    expect(findTool("phone_validation")?.path).toBe("/json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}");
    expect(findTool("malicious_url_scanner")?.path).toBe("/json/url/{YOUR_API_KEY_HERE}/{URL_HERE}");
  });
});

describe("IpQualityScoreClient", () => {
  test("emailValidation builds the templated path and parses the payload", async () => {
    const mock = makeFetch([jsonResponse(EMAIL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.emailValidation({ apiKey: "secret-key", email: "example@example.com" });

    expect(result.valid).toBe(true);
    expect(result.sanitized_email).toBe("example@example.com");
    expect(result.domain_age?.timestamp).toBe(1378837133);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://ipqualityscore.com");
    expect(url.pathname).toBe("/api/json/email/secret-key/example%40example.com");
  });

  test("phoneValidation forwards the optional country query parameter", async () => {
    const mock = makeFetch([jsonResponse(PHONE_SAMPLE)]);
    const client = new IpQualityScoreClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.phoneValidation({ apiKey: "k", phone: "18007132618", country: "US" });

    expect(result.carrier).toBe("ONVOY, LLC");
    expect(result.VOIP).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/json/phone/k/18007132618");
    expect(url.searchParams.get("country")).toBe("US");
  });

  test("maliciousUrlScanner encodes the scanned URL as a single path segment", async () => {
    const mock = makeFetch([jsonResponse(URL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.maliciousUrlScanner({ apiKey: "k", url: "https://google.com" });

    expect(result.domain).toBe("google.com");
    expect(result.risk_score).toBe(0);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/json/url/k/https%3A%2F%2Fgoogle.com");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited", success: false }, 429, { "Retry-After": "0" }),
      jsonResponse(EMAIL_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.emailValidation({ apiKey: "k", email: "a@b.co" });

    expect(result.success).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable", success: false }, 503),
      jsonResponse({ message: "unavailable", success: false }, 503),
      jsonResponse(PHONE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.phoneValidation({ apiKey: "k", phone: "123" });

    expect(result.request_id).toBe("8ctDi1gwuP");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "insufficient credits", success: false }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.maliciousUrlScanner({ apiKey: "k", url: "https://x.test" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.emailValidation({ apiKey: "k", email: "a@b.co" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(EMAIL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.emailValidation({ apiKey: "", email: "a@b.co" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(EMAIL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "ok\r\nEvil: 1" } });

    await expect(client.emailValidation({ apiKey: "k", email: "a@b.co" })).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP tool handlers", () => {
  test("email_validation handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(EMAIL_SAMPLE)]);
    const tool = createEmailValidationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", email: "user@example.com" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.deliverability).toBe("high.");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/json/email/k/user%40example.com");
  });

  test("phone_validation handler forwards country to the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PHONE_SAMPLE)]);
    const tool = createPhoneValidationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", phone: "18007132618", country: "UK" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.line_type).toBe("VOIP");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("country")).toBe("UK");
  });

  test("malicious_url_scanner handler calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(URL_SAMPLE)]);
    const tool = createMaliciousUrlScannerTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", url: "https://google.com" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.category).toBe("Search Engine");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject empty keys and unknown properties", () => {
    expect(EmailValidationInput.safeParse({ apiKey: "", email: "a@b.co" }).success).toBe(false);
    expect(PhoneValidationInput.safeParse({ apiKey: "k", phone: "1", unexpected: true }).success).toBe(false);
    expect(UrlScanInput.safeParse({ apiKey: "k" }).success).toBe(false);
  });
});
