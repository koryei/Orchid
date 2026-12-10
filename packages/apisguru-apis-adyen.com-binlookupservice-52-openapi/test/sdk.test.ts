import { describe, expect, test } from "bun:test";
import {
  BinLookupClient,
  BinLookupError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  type ThreeDSAvailabilityRequest,
} from "../src/client.js";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall, index: number) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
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

const availabilityRequest: ThreeDSAvailabilityRequest = {
  cardNumber: "4111111111111111",
  merchantAccount: "YOUR_MERCHANT_ACCOUNT",
};

describe("SDK_ENDPOINTS", () => {
  test("covers every BinLookup OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual(["POST /get3dsAvailability", "POST /getCostEstimate"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId).toMatch(/^post-/);
    }
    expect(DEFAULT_BASE_URL).toBe("https://pal-test.adyen.com/pal/servlet/BinLookup/v52");
  });
});

describe("BinLookupClient.get3dsAvailability", () => {
  test("posts JSON to the versioned BinLookup endpoint with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ threeDS1Supported: true }));
    const client = new BinLookupClient({ apiKey: "test-key", fetch });
    const result = await client.get3dsAvailability(availabilityRequest);

    expect(result.threeDS1Supported).toBe(true);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      "https://pal-test.adyen.com/pal/servlet/BinLookup/v52/get3dsAvailability"
    );
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(availabilityRequest);
  });

  test("sends basic authentication when username and password are configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ threeDS2supported: true }));
    const client = new BinLookupClient({ username: "ws@Company.Account", password: "secret", fetch });
    await client.get3dsAvailability(availabilityRequest);
    const call = calls[0] as RecordedCall;
    expect(call.headers.get("Authorization")).toBe(
      `Basic ${btoa("ws@Company.Account:secret")}`
    );
    expect(call.headers.get("X-API-Key")).toBeNull();
  });
});

describe("BinLookupClient.getCostEstimate", () => {
  test("returns the parsed cost estimate response", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({
        costEstimateAmount: { currency: "EUR", value: 12 },
        costEstimateReference: "REF123",
        resultCode: "Success",
      })
    );
    const client = new BinLookupClient({ fetch });
    const result = await client.getCostEstimate({
      amount: { currency: "EUR", value: 1234 },
      merchantAccount: "YOUR_MERCHANT_ACCOUNT",
      shopperInteraction: "Ecommerce",
    });

    expect(result.resultCode).toBe("Success");
    expect(result.costEstimateAmount?.value).toBe(12);
    expect(result.costEstimateReference).toBe("REF123");
    expect((calls[0] as RecordedCall).url).toBe(
      "https://pal-test.adyen.com/pal/servlet/BinLookup/v52/getCostEstimate"
    );
  });

  test("honours a custom base URL without trailing slashes", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new BinLookupClient({ baseUrl: "https://example.test/pal/v52/", fetch });
    await client.getCostEstimate({ amount: { value: 1 }, merchantAccount: "M" });
    expect((calls[0] as RecordedCall).url).toBe("https://example.test/pal/v52/getCostEstimate");
  });
});

describe("error handling", () => {
  test("throws BinLookupError with the response body for validation failures", async () => {
    const payload = { errorCode: "702", errorType: "validation", message: "Unexpected input: I", status: 400 };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload, 400));
    const client = new BinLookupClient({ fetch, maxRetries: 0 });

    const failure = client.get3dsAvailability(availabilityRequest);
    await expect(failure).rejects.toBeInstanceOf(BinLookupError);
    await failure.catch((error: unknown) => {
      const err = error as BinLookupError;
      expect(err.status).toBe(400);
      expect(err.body).toEqual(payload);
    });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ threeDS1Supported: true })
    );
    const client = new BinLookupClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.get3dsAvailability(availabilityRequest);
    expect(result.threeDS1Supported).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BinLookupClient({ fetch, maxRetries: 0 });
    await expect(client.getCostEstimate({ amount: { value: 5 }, merchantAccount: "M" })).rejects.toBeInstanceOf(
      BinLookupError
    );
  });

  test("blocks header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new BinLookupClient({ fetch, apiKey: "bad\r\nInjected: 1" });
    await expect(client.get3dsAvailability(availabilityRequest)).rejects.toBeInstanceOf(BinLookupError);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual([
      "POST /get3dsAvailability",
      "POST /getCostEstimate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ threeDS1Supported: false, threeDS2supported: true }));
    const client = new BinLookupClient({ fetch });
    const tool = getTool("binlookup_get3dsAvailability");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse(availabilityRequest);
    expect(parsed?.success).toBe(true);
    const result = await callTool("binlookup_get3dsAvailability", availabilityRequest, client);
    expect(result).toEqual({ threeDS1Supported: false, threeDS2supported: true });
    expect(calls).toHaveLength(1);
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new BinLookupClient({ fetch });
    await expect(
      callTool("binlookup_getCostEstimate", { amount: { currency: "EUR", value: 1 } }, client)
    ).rejects.toThrow(/Invalid input/);
    await expect(callTool("binlookup_getCostEstimate", { merchantAccount: "M" }, client)).rejects.toThrow(
      /Invalid input/
    );
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("binlookup_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("cost estimate handler returns the typed response", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ resultCode: "Success", surchargeType: "PASSTHROUGH" }));
    const client = new BinLookupClient({ fetch });
    const result = await callTool(
      "binlookup_getCostEstimate",
      {
        amount: { currency: "EUR", value: 1234 },
        merchantAccount: "YOUR_MERCHANT_ACCOUNT",
        assumptions: { assume3DSecureAuthenticated: true, assumeLevel3Data: true },
      },
      client
    );
    expect(result).toEqual({ resultCode: "Success", surchargeType: "PASSTHROUGH" });
  });
});
