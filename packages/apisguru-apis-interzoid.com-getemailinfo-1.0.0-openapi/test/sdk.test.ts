import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EmailInfoClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createGetEmailInfoTool, findTool, GetEmailInfoInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  Email: "hello@example.com",
  Info: "Email address is valid",
  Geolocation: "United States",
  IsGeneric: "false",
  IsDisposable: "false",
  IsEducational: "false",
  IsGovernment: "false",
  IsOrganizational: "false",
  IsVulgar: "false",
  Response: "Success",
  Code: "200",
  Credits: "999",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getemailinfo", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getemailinfo");
    expect(endpoint?.operationId).toBe("getemailinfo");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getemailinfo");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_email_info")?.path).toBe("/getemailinfo");
  });
});

describe("EmailInfoClient", () => {
  test("sends license and email query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEmailInfo({ license: "lic-key", email: "hello@example.com" });

    expect(result.Email).toBe("hello@example.com");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getemailinfo");
    expect(url.searchParams.get("license")).toBe("lic-key");
    expect(url.searchParams.get("email")).toBe("hello@example.com");
  });

  test("parses the full email information payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new EmailInfoClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getEmailInfo({ license: "k", email: "a@b.co" });

    expect(result.Response).toBe("Success");
    expect(result.IsDisposable).toBe("false");
    expect(result.Geolocation).toBe("United States");
    expect(result.Credits).toBe("999");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getemailinfo?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getEmailInfo({ license: "k", email: "a@b.co" });

    expect(result.Email).toBe("hello@example.com");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getEmailInfo({ license: "k", email: "a@b.co" });

    expect(result.Code).toBe("200");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "email address not valid" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getEmailInfo({ license: "k", email: "bad" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getEmailInfo({ license: "k", email: "a@b.co" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects missing parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getEmailInfo({ license: "", email: "a@b.co" })).rejects.toThrow("license is required");
    await expect(client.getEmailInfo({ license: "k", email: "" })).rejects.toThrow("email is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getEmailInfo({ license: "k", email: "a@b.co" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP tool handlers", () => {
  test("get_email_info handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetEmailInfoTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", email: "a@b.co" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.Info).toBe("Email address is valid");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("email")).toBe("a@b.co");
  });

  test("get_email_info schema rejects an empty license", () => {
    const parsed = GetEmailInfoInput.safeParse({ license: "", email: "a@b.co" });
    expect(parsed.success).toBe(false);
  });

  test("get_email_info schema rejects unknown properties", () => {
    const parsed = GetEmailInfoInput.safeParse({ license: "k", email: "a@b.co", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
