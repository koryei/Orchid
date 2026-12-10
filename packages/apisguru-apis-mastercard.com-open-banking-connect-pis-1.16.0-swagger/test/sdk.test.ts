import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ConsentInitiationResponse,
  type FetchLike,
  type HealthResponse,
  type PaymentStatusResponse,
  type TransferResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const REQUEST_ID = "123e4567-e89b-12d3-a456-426655440000";
const ASPSP_ID = "420e5cff-0e2a-4156-991a-f6eeef0478cf";
const CONSENT_ID = "GFiTpF3:EBy5xGqQMatk";

const SPEC_OPERATIONS = [
  "POST /payments/aspsps",
  "POST /payments/consents/raw",
  "POST /payments/cross-border-credit-transfers",
  "POST /payments/cross-border-credit-transfers/consents",
  "POST /payments/cross-border-credit-transfers/payment-status",
  "POST /payments/domestic-credit-transfers",
  "POST /payments/domestic-credit-transfers/consents",
  "POST /payments/domestic-credit-transfers/payment-status",
  "GET /payments/health",
  "POST /payments/sepa-credit-transfers",
  "POST /payments/sepa-credit-transfers/consents",
  "POST /payments/sepa-credit-transfers/payment-status",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_OPERATIONS);
    expect(new Set(keys).size).toBe(SPEC_OPERATIONS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getHealth performs a GET on /payments/health and decodes the payload", async () => {
    const payload: HealthResponse = {
      status: "UP",
      statusMessage: "",
      connectors: [{ name: "Buffalo", status: "UP" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const health = await client.getHealth();
    expect(health).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://api.mastercard.com/openbanking/sandbox/connect/api/payments/health"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("postAspsps serialises the JSON request body and content type", async () => {
    const response = {
      aspsps: [{ id: ASPSP_ID, name: "Wood bank" }],
      originalRequestInfo: { xRequestId: REQUEST_ID },
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = createClient({ fetch });
    const body = { requestInfo: { xRequestId: REQUEST_ID }, country: "GB" };
    const result = await client.postAspsps(body);
    expect(result).toEqual(response);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/payments/aspsps")).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("redeem operations decode the transfer envelope for all three payment schemes", async () => {
    const transfer: TransferResponse = {
      consent: { consentId: CONSENT_ID, consentRequestId: "req-1", signatureStatus: "VALID" },
      originalRequestInfo: { xRequestId: REQUEST_ID },
      transfer: { paymentId: "p-1", transactionStatus: "ACSC" },
    };
    const { fetch, calls } = mockFetch(() => json(transfer));
    const client = new OrchidClient({ fetch });
    const requestInfo = {
      aspspId: ASPSP_ID,
      authorization: "code=abc&state=def",
      xRequestId: REQUEST_ID,
    };
    expect(await client.postDomesticCreditTransfers({ requestInfo })).toEqual(transfer);
    expect(await client.postSepaCreditTransfers({ requestInfo })).toEqual(transfer);
    expect(await client.postCrossBorderCreditTransfers({ requestInfo })).toEqual(transfer);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/openbanking/sandbox/connect/api/payments/domestic-credit-transfers",
      "/openbanking/sandbox/connect/api/payments/sepa-credit-transfers",
      "/openbanking/sandbox/connect/api/payments/cross-border-credit-transfers",
    ]);
  });

  test("payment-status operations forward paymentId and consentId", async () => {
    const payload: PaymentStatusResponse = {
      originalRequestInfo: { xRequestId: REQUEST_ID },
      payments: { transactionStatus: "PDNG" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const body = {
      paymentId: "p-1",
      requestInfo: { aspspId: ASPSP_ID, consentId: CONSENT_ID, xRequestId: REQUEST_ID },
    };
    expect(await client.postCrossBorderCreditTransfersPaymentStatus(body)).toEqual(payload);
    expect(await client.postDomesticCreditTransfersPaymentStatus(body)).toEqual(payload);
    expect(await client.postSepaCreditTransfersPaymentStatus(body)).toEqual(payload);
    expect(calls).toHaveLength(3);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("consents operations decode the SCA redirect link", async () => {
    const payload: ConsentInitiationResponse = {
      _links: { scaRedirect: "https://bank1.com/sca/login" },
      aspspSCAApproach: "REDIRECT",
      consentRequestId: "req-1",
      originalRequestInfo: { xRequestId: REQUEST_ID },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const minimal = {
      payments: {
        creditorAccount: { iban: "PL45222222222222222222222222" },
        creditorAddress: { country: "PL" },
        creditorAgent: { bicfi: "BARCGB22XXX" },
        creditorName: "Wood bank",
        debtorName: "NordPole PLC",
        endToEndIdentification: "Notification",
        instructedAmount: { amount: 200, currency: "EUR" },
        instructionPriority: "Normal",
        localInstrument: "SEPA",
      },
      requestInfo: {
        aspspId: ASPSP_ID,
        tppRedirectURI: "https://tpp-ob.com/callback",
        xRequestId: REQUEST_ID,
      },
    };
    expect(await client.postSepaCreditTransfersConsents(minimal)).toEqual(payload);
    expect(await client.postDomesticCreditTransfersConsents(minimal)).toEqual(payload);
    expect(await client.postCrossBorderCreditTransfersConsents(minimal)).toEqual(payload);
    expect(calls).toHaveLength(3);
  });

  test("postConsentsRaw returns the raw consent string", async () => {
    const payload = {
      rawConsent: "raw-consent-data",
      originalRequestInfo: { xRequestId: REQUEST_ID },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.postConsentsRaw({
      requestInfo: { aspspId: ASPSP_ID, consentId: CONSENT_ID, xRequestId: REQUEST_ID },
    });
    expect(result.rawConsent).toBe("raw-consent-data");
    expect(calls[0]?.url.endsWith("/payments/consents/raw")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Errors: {} }, 429, { "Retry-After": "0" }) : json({ status: "UP" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHealth()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getHealth().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Errors: { Error: [] } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: { Error: [] } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.postAspsps({ requestInfo: { xRequestId: REQUEST_ID } })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHealth()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getHealth({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin targets", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/payments/health")
    ).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("//evil.test/payments/health")).toThrow(
      "Protocol-relative paths are not allowed"
    );
    expect(() => new OrchidClient().buildUrl("https://evil.test/payments/health")).toThrow(
      "Absolute URLs are not allowed"
    );
  });

  test("sanitises CRLF sequences in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getHealth()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SPEC_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_health handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "UP" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_health");
    if (!tool) {
      throw new Error("get_health tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"UP"}');
  });

  test("list_aspsps handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Errors: { Error: [] } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_aspsps", { requestInfo: { xRequestId: "nope" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_aspsps", {
      requestInfo: { xRequestId: REQUEST_ID },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
