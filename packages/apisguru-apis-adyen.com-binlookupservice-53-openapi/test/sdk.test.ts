import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BinLookupClient,
  SDK_ENDPOINTS,
  createBinLookupClient,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createMcpServer, createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE_URL = "https://pal-test.adyen.com/pal/servlet/BinLookup/v53";

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(["POST /get3dsAvailability", "POST /getCostEstimate"]);
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(operationIds).toEqual(["post-get3dsAvailability", "post-getCostEstimate"]);
  });
});

describe("BinLookupClient", () => {
  test("posts 3DS availability request and parses the response", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({
        threeDS1Supported: true,
        threeDS2CardRangeDetails: [],
        threeDS2supported: false,
      })
    );
    const client = new BinLookupClient({ fetch, apiKey: "test-api-key" });
    const response = await client.get3dsAvailability({
      merchantAccount: "TestMerchant",
      cardNumber: "4111111111111111",
    });

    expect(response.threeDS1Supported).toBe(true);
    expect(response.threeDS2supported).toBe(false);
    expect(calls.length).toBe(1);
    const call = calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE_URL}/get3dsAvailability`);
    expect(call.headers.get("X-API-Key")).toBe("test-api-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      merchantAccount: "TestMerchant",
      cardNumber: "4111111111111111",
    });
  });

  test("uses basic auth when username and password are configured", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({
        costEstimateAmount: { currency: "EUR", value: 12 },
        resultCode: "Success",
        surchargeType: "PASSTHROUGH",
      })
    );
    const client = createBinLookupClient({
      fetch,
      username: "ws@Company.Test",
      password: "secret",
      baseUrl: BASE_URL,
    });
    const response = await client.getCostEstimate({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "TestMerchant",
    });

    expect(response.resultCode).toBe("Success");
    expect(response.costEstimateAmount?.value).toBe(12);
    const call = calls[0]!;
    expect(call.url).toBe(`${BASE_URL}/getCostEstimate`);
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("ws@Company.Test:secret")}`);
    expect(call.headers.get("X-API-Key")).toBeNull();
  });

  test("retries on 503 and succeeds on a later attempt", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return jsonResponse({ status: 503, message: "Service Unavailable" }, 503);
      }
      return jsonResponse({ threeDS1Supported: true, threeDS2supported: true });
    });
    const client = new BinLookupClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const response = await client.get3dsAvailability({ merchantAccount: "TestMerchant" });

    expect(response.threeDS2supported).toBe(true);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and body on a 400 response", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ errorCode: "702", errorType: "validation", message: "Unexpected input", status: 400 }, 400)
    );
    const client = new BinLookupClient({ fetch, maxRetries: 0 });
    const error = await client
      .getCostEstimate({ amount: { currency: "EUR", value: 1 }, merchantAccount: "TestMerchant" })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new BinLookupClient({
      fetch,
      headers: { "X-Evil": "value\r\nInjected: 1" },
    });
    expect(client.get3dsAvailability({ merchantAccount: "TestMerchant" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("raises ApiError on malformed JSON from a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new BinLookupClient({ fetch, maxRetries: 0 });
    const error = await client
      .get3dsAvailability({ merchantAccount: "TestMerchant" })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI endpoint with method, path, schema and handler", () => {
    const summary = MCP_TOOLS.map((tool) => ({
      name: tool.name,
      method: tool.method,
      path: tool.path,
      hasSchema: typeof tool.inputSchema.safeParse === "function",
      hasHandler: typeof tool.handler === "function",
    }));
    expect(summary).toEqual([
      {
        name: "get3dsAvailability",
        method: "POST",
        path: "/get3dsAvailability",
        hasSchema: true,
        hasHandler: true,
      },
      {
        name: "getCostEstimate",
        method: "POST",
        path: "/getCostEstimate",
        hasSchema: true,
        hasHandler: true,
      },
    ]);
  });

  test("strict schemas reject unknown fields and missing required values", () => {
    const costTool = MCP_TOOLS.find((tool) => tool.name === "getCostEstimate")!;
    const unknownField = costTool.inputSchema.safeParse({
      amount: { currency: "EUR", value: 100 },
      merchantAccount: "TestMerchant",
      unexpected: true,
    });
    expect(unknownField.success).toBe(false);

    const missingMerchant = costTool.inputSchema.safeParse({
      amount: { currency: "EUR", value: 100 },
    });
    expect(missingMerchant.success).toBe(false);

    const badCurrency = costTool.inputSchema.safeParse({
      amount: { currency: "EURO", value: 100 },
      merchantAccount: "TestMerchant",
    });
    expect(badCurrency.success).toBe(false);

    const valid = costTool.inputSchema.safeParse({
      amount: { currency: "EUR", value: 100 },
      merchantAccount: "TestMerchant",
      shopperInteraction: "Ecommerce",
    });
    expect(valid.success).toBe(true);
  });

  test("handler executes the SDK call against the mock transport", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ costEstimateAmount: { currency: "EUR", value: 5 }, resultCode: "Success" })
    );
    const tools = createMcpTools(new BinLookupClient({ fetch }));
    const costTool = tools.find((tool) => tool.name === "getCostEstimate")!;
    const result = await costTool.handler({
      amount: { currency: "EUR", value: 500 },
      merchantAccount: "TestMerchant",
    });

    expect((result as { resultCode?: string }).resultCode).toBe("Success");
    expect(calls[0]!.url).toBe(`${BASE_URL}/getCostEstimate`);
  });

  test("callTool returns an error result for invalid input and a text result for success", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ threeDS1Supported: true }));
    const server = createMcpServer({ fetch });

    const invalid = await server.call("get3dsAvailability", { merchantAccount: "" });
    expect(invalid.isError).toBe(true);

    const unknown = await server.call("doesNotExist", {});
    expect(unknown.isError).toBe(true);

    const ok = await callTool(server.tools, "get3dsAvailability", { merchantAccount: "TestMerchant" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]!.text)).toEqual({ threeDS1Supported: true });
  });
});
