import { describe, expect, test } from "bun:test";
import {
  BinLookupApiError,
  BinLookupClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
} from "../src/client.js";
import { BinLookupMcpServer, MCP_TOOLS, costEstimateInputSchema, threeDSAvailabilityInputSchema } from "../src/mcp.js";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(responses: Response[]): { fetch: typeof fetch; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  const queue = [...responses];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = queue.shift();
    if (!next) {
      throw new Error("no mocked response left");
    }
    return next;
  };
  return { fetch: fetchFn as typeof fetch, calls };
}

const availabilityResponse = {
  threeDS1Supported: true,
  threeDS2CardRangeDetails: [],
  threeDS2supported: false,
};

const costEstimateResponse = {
  costEstimateAmount: { currency: "EUR", value: 12 },
  resultCode: "Success",
  surchargeType: "PASSTHROUGH",
};

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(["POST /get3dsAvailability", "POST /getCostEstimate"]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.startsWith("post-")).toBe(true);
    }
  });
});

describe("BinLookupClient", () => {
  test("get3dsAvailability posts JSON to the default base URL with an API key", async () => {
    const mock = mockFetch([jsonResponse(availabilityResponse)]);
    const client = new BinLookupClient({ apiKey: "test-api-key", fetch: mock.fetch });
    const result = await client.get3dsAvailability({
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      cardNumber: "4111111111111111",
    });

    expect(result.threeDS1Supported).toBe(true);
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/get3dsAvailability`);
    expect(call?.headers.get("X-API-Key")).toBe("test-api-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      cardNumber: "4111111111111111",
    });
  });

  test("getCostEstimate posts the request body and returns the parsed response", async () => {
    const mock = mockFetch([jsonResponse(costEstimateResponse)]);
    const client = new BinLookupClient({
      baseUrl: "https://example.test/pal/servlet/BinLookup/v40/",
      fetch: mock.fetch,
    });
    const result = await client.getCostEstimate({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      cardNumber: "5101180000000007",
    });

    expect(result.resultCode).toBe("Success");
    expect(result.surchargeType).toBe("PASSTHROUGH");
    expect(mock.calls[0]?.url).toBe("https://example.test/pal/servlet/BinLookup/v40/getCostEstimate");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      cardNumber: "5101180000000007",
    });
  });

  test("uses HTTP basic authentication when a username is configured", async () => {
    const mock = mockFetch([jsonResponse(costEstimateResponse)]);
    const client = new BinLookupClient({
      username: "ws@Company.Account",
      password: "secret-value",
      fetch: mock.fetch,
    });
    await client.getCostEstimate({ amount: { currency: "EUR", value: 1 }, merchantAccount: "acct" });

    const auth = mock.calls[0]?.headers.get("Authorization") ?? "";
    expect(auth.startsWith("Basic ")).toBe(true);
    expect(atob(auth.slice(6))).toBe("ws@Company.Account:secret-value");
    expect(mock.calls[0]?.headers.get("X-API-Key")).toBeNull();
  });

  test("retries retryable 503 responses and then succeeds", async () => {
    const mock = mockFetch([
      jsonResponse({ errorType: "internal" }, 503),
      jsonResponse({ errorType: "internal" }, 503),
      jsonResponse(costEstimateResponse),
    ]);
    const client = new BinLookupClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.getCostEstimate({
      amount: { currency: "EUR", value: 100 },
      merchantAccount: "acct",
    });

    expect(result.resultCode).toBe("Success");
    expect(mock.calls).toHaveLength(3);
  });

  test("throws BinLookupApiError carrying the ServiceError body on 400", async () => {
    const errorBody = { errorCode: "702", errorType: "validation", message: "Unexpected input", status: 400 };
    const mock = mockFetch([jsonResponse(errorBody, 400)]);
    const client = new BinLookupClient({ fetch: mock.fetch, maxRetries: 0 });

    const failure = client.get3dsAvailability({ merchantAccount: "acct" });
    await expect(failure).rejects.toBeInstanceOf(BinLookupApiError);
    await expect(failure).rejects.toMatchObject({ status: 400, body: errorBody });
  });

  test("rejects header values containing CRLF sequences", () => {
    expect(() => new BinLookupClient({ apiKey: "bad\r\nInjected: 1" })).toThrow();
  });

  test("aborts requests that exceed the configured timeout", async () => {
    const hangingFetch = ((_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    }) as typeof fetch;
    const client = new BinLookupClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const failure = client.get3dsAvailability({ merchantAccount: "acct" });
    await expect(failure).rejects.toThrow();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with strict schemas and handlers", () => {
    const pairs = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(pairs).toEqual(["POST /get3dsAvailability", "POST /getCostEstimate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("get3dsAvailability schema requires merchantAccount and rejects unknown keys", () => {
    expect(threeDSAvailabilityInputSchema.safeParse({}).success).toBe(false);
    expect(threeDSAvailabilityInputSchema.safeParse({ merchantAccount: "acct" }).success).toBe(true);
    expect(threeDSAvailabilityInputSchema.safeParse({ merchantAccount: "acct", unexpected: 1 }).success).toBe(false);
    expect(threeDSAvailabilityInputSchema.safeParse({ merchantAccount: "acct", brands: [1] }).success).toBe(false);
  });

  test("getCostEstimate schema validates the amount object and enumerations", () => {
    const base = { amount: { currency: "EUR", value: 10 }, merchantAccount: "acct" };
    expect(costEstimateInputSchema.safeParse(base).success).toBe(true);
    expect(costEstimateInputSchema.safeParse({ merchantAccount: "acct" }).success).toBe(false);
    expect(costEstimateInputSchema.safeParse({ ...base, amount: { currency: "EURO", value: 10 } }).success).toBe(false);
    expect(costEstimateInputSchema.safeParse({ ...base, shopperInteraction: "Fax" }).success).toBe(false);
    expect(costEstimateInputSchema.safeParse({ ...base, shopperInteraction: "Ecommerce" }).success).toBe(true);
    expect(costEstimateInputSchema.safeParse({ ...base, cardNumber: "123" }).success).toBe(false);
  });
});

describe("BinLookupMcpServer", () => {
  test("callTool validates input and executes the SDK handler for get3dsAvailability", async () => {
    const mock = mockFetch([jsonResponse(availabilityResponse)]);
    const server = new BinLookupMcpServer({ apiKey: "key", fetch: mock.fetch });
    const result = await server.callTool<typeof availabilityResponse>("get3dsAvailability", {
      merchantAccount: "acct",
    });

    expect(result.content[0]?.json).toEqual(availabilityResponse);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/get3dsAvailability`);
  });

  test("callTool executes the getCostEstimate handler and returns JSON content", async () => {
    const mock = mockFetch([jsonResponse(costEstimateResponse)]);
    const server = new BinLookupMcpServer({ fetch: mock.fetch });
    const result = await server.callTool<typeof costEstimateResponse>("getCostEstimate", {
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "acct",
      assumptions: { assume3DSecureAuthenticated: true },
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0]?.json.resultCode).toBe("Success");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "acct",
      assumptions: { assume3DSecureAuthenticated: true },
    });
  });

  test("callTool rejects invalid input before any HTTP call", async () => {
    const mock = mockFetch([]);
    const server = new BinLookupMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("getCostEstimate", { merchantAccount: "acct" })).rejects.toThrow();
    expect(mock.calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    const server = new BinLookupMcpServer({ fetch: mockFetch([]).fetch });
    await expect(server.callTool("deleteEverything", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("listTools reports every tool with its method and path", () => {
    const server = new BinLookupMcpServer();
    const tools = server.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(["get3dsAvailability", "getCostEstimate"]);
    expect(tools.every((tool) => tool.method === "POST")).toBe(true);
  });
});
