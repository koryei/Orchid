import { describe, expect, test } from "bun:test";
import { ApiError, IbanApiClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const EXAMPLE_IBAN = "EE382200221020145685";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /balance",
      "GET /validate",
      "GET /validate-basic",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("IbanApiClient", () => {
  test("getBalance calls /balance with the API key", async () => {
    const payload = {
      data: { bank_balance: 100, basic_balance: 2000, expiry_date: "2021-05-16" },
      message: "SUCCESS",
      result: 200,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new IbanApiClient({ fetch, apiKey: "secret-key" });
    const balance = await client.getBalance();
    expect(balance).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.ibanapi.com");
    expect(url.pathname).toBe("/v1/balance");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("validateIban forwards the iban query parameter", async () => {
    const payload = {
      data: { bban: "2200221020145685", country_code: "EE", sepa_member: "Yes" },
      expremental: 0,
      message: "Valid IBAN Number",
      result: 200,
      validations: [{ message: "Valid IBAN Checksum", result: 200 }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.validateIban(EXAMPLE_IBAN);
    expect(result.message).toBe("Valid IBAN Number");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/validate");
    expect(url.searchParams.get("iban")).toBe(EXAMPLE_IBAN);
    expect(url.searchParams.has("api_key")).toBe(false);
  });

  test("validateIbanBasic honours a custom baseUrl and keeps the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Valid IBAN Number", result: 200 }));
    const client = new IbanApiClient({ fetch, baseUrl: "https://example.test/v1/" });
    const result = await client.validateIbanBasic(EXAMPLE_IBAN);
    expect(result.result).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/validate-basic");
    expect(url.searchParams.get("iban")).toBe(EXAMPLE_IBAN);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: 200 })
    );
    const client = new IbanApiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBalance()).resolves.toEqual({ result: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down", result: 503 }, 503));
    const client = new IbanApiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBalance().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down", result: 503 });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 invalid key responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Invalid API Key", result: 403 }, 403));
    const client = new IbanApiClient({ fetch, maxRetries: 3 });
    await expect(client.validateIban(EXAMPLE_IBAN)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IbanApiClient({ fetch, maxRetries: 0 });
    await expect(client.getBalance()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new IbanApiClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/balance")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ result: 200 }));
    const client = new IbanApiClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getBalance()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /balance", "GET /validate", "GET /validate-basic"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_balance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { bank_balance: 1 }, result: 200 }));
    const tools = createMcpTools(new IbanApiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_balance");
    if (!tool) {
      throw new Error("get_balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"data":{"bank_balance":1},"result":200}');
  });

  test("validate_iban handler rejects a malformed IBAN before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: 200 }));
    const server = createMcpServer(new IbanApiClient({ fetch }));
    const invalid = await server.callTool("validate_iban", { iban: "1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("validate_iban_basic handler forwards the iban", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Valid IBAN Number", result: 200 }));
    const server = createMcpServer(new IbanApiClient({ fetch }));
    const ok = await server.callTool("validate_iban_basic", { iban: EXAMPLE_IBAN });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/validate-basic");
    expect(url.searchParams.get("iban")).toBe(EXAMPLE_IBAN);
  });

  test("validate_iban reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom", result: 500 }, 500));
    const server = createMcpServer(new IbanApiClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("validate_iban", { iban: EXAMPLE_IBAN });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new IbanApiClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
