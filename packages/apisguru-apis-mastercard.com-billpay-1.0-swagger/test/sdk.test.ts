import { describe, expect, test } from "bun:test";
import { ApiError, BillPayClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/JSON", ...headers },
  });
}

const successBody = {
  BillPayAccountValidation: {
    RppsId: "99887761",
    BillerId: "9998887771",
    AccountNumber: "1234567890",
    TransactionAmount: "250.00",
    ResponseString: "Successful",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /isRoutingValid",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BillPayClient", () => {
  test("validateRouting posts JSON to /isRoutingValid and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(successBody));
    const client = new BillPayClient({ fetch, accessToken: "token-123" });
    const response = await client.validateRouting({
      BillPayAccountValidation: {
        RppsId: "99887761",
        BillerId: "9998887771",
        AccountNumber: "1234567890",
        TransactionAmount: "250.00",
      },
    });
    expect(response.BillPayAccountValidation?.ResponseString).toBe("Successful");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.mastercard.com/billpayAPI/v1/isRoutingValid");
    expect(calls[0]?.headers.get("Accept")).toBe("application/JSON");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/JSON");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      BillPayAccountValidation: {
        RppsId: "99887761",
        BillerId: "9998887771",
        AccountNumber: "1234567890",
        TransactionAmount: "250.00",
      },
    });
  });

  test("honours a custom base URL and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json(successBody));
    const client = createClient({
      fetch,
      baseUrl: "https://sandbox.example.test/billpay/v1/",
      headers: { "X-Request-Id": "abc" },
    });
    await client.validateRouting({ BillPayAccountValidation: { BillerId: "1" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://sandbox.example.test");
    expect(url.pathname).toBe("/billpay/v1/isRoutingValid");
    expect(calls[0]?.headers.get("X-Request-Id")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(successBody)
    );
    const client = new BillPayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.validateRouting({});
    expect(response.BillPayAccountValidation?.RppsId).toBe("99887761");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const errorBody = { Errors: { Error: [{ ReasonCode: "SERVICE_UNAVAILABLE", Source: "System" }] } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new BillPayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.validateRouting({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 401));
    const client = new BillPayClient({ fetch, maxRetries: 3 });
    await expect(client.validateRouting({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BillPayClient({ fetch, maxRetries: 0 });
    await expect(client.validateRouting({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BillPayClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.validateRouting({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URL protocols", () => {
    const client = new BillPayClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/isRoutingValid")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(successBody));
    const client = new BillPayClient({ fetch, headers: { "X-Trace": "a\r\nB: c" } });
    await expect(client.validateRouting({})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /isRoutingValid"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({ BillPayAccountValidation: { unknownField: "x" } }).success
      ).toBe(false);
    }
  });

  test("validate_routing handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(successBody));
    const tools = createMcpTools(new BillPayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "validate_routing");
    if (!tool) {
      throw new Error("validate_routing tool missing");
    }
    const result = await tool.handler({
      BillPayAccountValidation: { RppsId: "99887761", AccountNumber: "1234567890" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(successBody);
    expect(calls).toHaveLength(1);
  });

  test("validate_routing reports API failures with reason codes as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ Errors: { Error: [{ ReasonCode: "INVALID_BILLER", Source: "BillerId" }] } }, 400)
    );
    const server = createMcpServer(new BillPayClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("validate_routing", { BillPayAccountValidation: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("400:");
    expect(failure.content[0]?.text).toContain("INVALID_BILLER: BillerId");
  });

  test("validate_routing rejects schema violations before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(successBody));
    const server = createMcpServer(new BillPayClient({ fetch }));
    const invalid = await server.callTool("validate_routing", {
      BillPayAccountValidation: { AccountNumber: "123" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new BillPayClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
