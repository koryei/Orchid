import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SPEC_ENDPOINTS: readonly string[] = [
  "GET /v1/accounts",
  "GET /v1/accounts/{account-id}",
  "GET /v1/accounts/{account-id}/balances",
  "GET /v1/accounts/{account-id}/transactions",
  "GET /v1/accounts/{account-id}/transactions/{transactionId}",
  "POST /v1/consents",
  "DELETE /v1/consents/{consentId}",
  "GET /v1/consents/{consentId}",
  "GET /v1/consents/{consentId}/authorisations",
  "POST /v1/consents/{consentId}/authorisations",
  "GET /v1/consents/{consentId}/authorisations/{authorisationId}",
  "PUT /v1/consents/{consentId}/authorisations/{authorisationId}",
  "GET /v1/consents/{consentId}/status",
  "POST /v1/funds-confirmations",
  "POST /v1/signing-baskets",
  "DELETE /v1/signing-baskets/{basketId}",
  "GET /v1/signing-baskets/{basketId}",
  "GET /v1/signing-baskets/{basketId}/authorisations",
  "POST /v1/signing-baskets/{basketId}/authorisations",
  "GET /v1/signing-baskets/{basketId}/authorisations/{authorisationId}",
  "PUT /v1/signing-baskets/{basketId}/authorisations/{authorisationId}",
  "GET /v1/signing-baskets/{basketId}/status",
  "POST /v1/{payment-service}/{payment-product}",
  "DELETE /v1/{payment-service}/{payment-product}/{paymentId}",
  "GET /v1/{payment-service}/{payment-product}/{paymentId}",
  "GET /v1/{payment-service}/{payment-product}/{paymentId}/authorisations",
  "POST /v1/{payment-service}/{payment-product}/{paymentId}/authorisations",
  "GET /v1/{payment-service}/{payment-product}/{paymentId}/authorisations/{authorisationId}",
  "PUT /v1/{payment-service}/{payment-product}/{paymentId}/authorisations/{authorisationId}",
  "GET /v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations",
  "POST /v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations",
  "GET /v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations/{authorisationId}",
  "PUT /v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations/{authorisationId}",
  "GET /v1/{payment-service}/{payment-product}/{paymentId}/status",
];

const payment = {
  paymentService: "payments",
  paymentProduct: "swiss-sepa-credit-transfers",
  paymentId: "pay-123",
} as const;

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([...SPEC_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient account access", () => {
  test("getAccountList hits /v1/accounts with bearer auth and headers", async () => {
    const payload = { accounts: [{ resourceId: "acc-1", currency: "CHF" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.getAccountList({
      headers: { "X-Request-ID": "req-1", "Consent-ID": "consent-1" },
      query: { withBalance: true },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/accounts");
    expect(url.searchParams.get("withBalance")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("X-Request-ID")).toBe("req-1");
    expect(calls[0]?.headers.get("Consent-ID")).toBe("consent-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("readAccountDetails and getBalances encode the account id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ account: { resourceId: "acc-42" } }));
    const client = createClient({ fetch, baseUrl: "https://bank.example/api/" });
    await client.readAccountDetails({ accountId: "acc-42" });
    await client.getBalances({ accountId: "acc-42" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/accounts/acc-42",
      "/api/v1/accounts/acc-42/balances",
    ]);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://bank.example");
  });

  test("getTransactionList forwards date and booking status query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ transactions: { booked: [] } }));
    const client = new OrchidClient({ fetch });
    await client.getTransactionList(
      { accountId: "acc-7" },
      { query: { dateFrom: "2020-01-01", bookingStatus: "both", deltaList: false } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/accounts/acc-7/transactions");
    expect(url.searchParams.get("dateFrom")).toBe("2020-01-01");
    expect(url.searchParams.get("bookingStatus")).toBe("both");
    expect(url.searchParams.get("deltaList")).toBe("false");
  });

  test("getTransactionDetails resolves both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ transactionsDetails: { transactionId: "tx-9" } }));
    const client = new OrchidClient({ fetch });
    await client.getTransactionDetails({ accountId: "acc-1", transactionId: "tx-9" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/accounts/acc-1/transactions/tx-9");
  });
});

describe("OrchidClient consent and payment flows", () => {
  test("createConsent posts a JSON body with Content-Type", async () => {
    const body = { access: { availableAccounts: "allAccounts" }, recurringIndicator: "true" };
    const { fetch, calls } = mockFetch(() => json({ consentId: "consent-1", consentStatus: "received" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createConsent({ body });
    expect(result).toEqual({ consentId: "consent-1", consentStatus: "received" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("deleteConsent uses DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteConsent("consent-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/consents/consent-1");
  });

  test("getConsentStatus and startConsentAuthorisation address nested consent paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ consentStatus: "valid" }));
    const client = new OrchidClient({ fetch });
    await client.getConsentStatus("consent-9");
    await client.startConsentAuthorisation("consent-9", { body: { psuData: { password: "x" } } });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/consents/consent-9/status",
      "POST /v1/consents/consent-9/authorisations",
    ]);
  });

  test("updateConsentsPsuData uses PUT on the authorisation resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ scaStatus: "psuAuthenticated" }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateConsentsPsuData("consent-1", "auth-1", {
      body: { psuData: { password: "start12" } },
    });
    expect(result).toEqual({ scaStatus: "psuAuthenticated" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/consents/consent-1/authorisations/auth-1");
  });

  test("initiatePayment builds the templated payment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ paymentId: "pay-1", transactionStatus: "RCVD" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.initiatePayment({
      paymentService: "bulk-payments",
      paymentProduct: "pain.001-sepa-credit-transfers",
    });
    expect(result).toEqual({ paymentId: "pay-1", transactionStatus: "RCVD" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/bulk-payments/pain.001-sepa-credit-transfers"
    );
  });

  test("payment authorisation helpers share one resolved payment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ authorisationIds: ["auth-1"] }));
    const client = new OrchidClient({ fetch });
    const authorisation = { ...payment, authorisationId: "auth-1" };
    await client.getPaymentInitiationAuthorisation(payment);
    await client.startPaymentAuthorisation(payment);
    await client.getPaymentInitiationScaStatus(authorisation);
    await client.updatePaymentPsuData(authorisation, {
      body: { scaAuthenticationData: "123456" },
    });
    await client.getPaymentInitiationCancellationAuthorisationInformation(payment);
    await client.startPaymentInitiationCancellationAuthorisation(payment);
    await client.getPaymentCancellationScaStatus(authorisation);
    await client.updatePaymentCancellationPsuData(authorisation);
    await client.getPaymentInitiationStatus(payment);
    await client.cancelPayment(payment);
    const base = "/v1/payments/swiss-sepa-credit-transfers/pay-123";
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${base}/authorisations`,
      `POST ${base}/authorisations`,
      `GET ${base}/authorisations/auth-1`,
      `PUT ${base}/authorisations/auth-1`,
      `GET ${base}/cancellation-authorisations`,
      `POST ${base}/cancellation-authorisations`,
      `GET ${base}/cancellation-authorisations/auth-1`,
      `PUT ${base}/cancellation-authorisations/auth-1`,
      `GET ${base}/status`,
      `DELETE ${base}`,
    ]);
    expect(calls[3]?.body).toBe("{\"scaAuthenticationData\":\"123456\"}");
  });

  test("signing basket and funds confirmation helpers hit their resources", async () => {
    const { fetch, calls } = mockFetch(() => json({ fundsAvailable: true }));
    const client = new OrchidClient({ fetch });
    await client.createSigningBasket({ body: { paymentIds: ["p1"] } });
    await client.getSigningBasket("basket-1");
    await client.getSigningBasketAuthorisation("basket-1");
    await client.startSigningBasketAuthorisation("basket-1");
    await client.getSigningBasketScaStatus("basket-1", "auth-2");
    await client.updateSigningBasketPsuData("basket-1", "auth-2");
    await client.getSigningBasketStatus("basket-1");
    await client.deleteSigningBasket("basket-1");
    await client.checkAvailabilityOfFunds({ body: { instructedAmount: { amount: "123", currency: "EUR" } } });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v1/signing-baskets",
      "GET /v1/signing-baskets/basket-1",
      "GET /v1/signing-baskets/basket-1/authorisations",
      "POST /v1/signing-baskets/basket-1/authorisations",
      "GET /v1/signing-baskets/basket-1/authorisations/auth-2",
      "PUT /v1/signing-baskets/basket-1/authorisations/auth-2",
      "GET /v1/signing-baskets/basket-1/status",
      "DELETE /v1/signing-baskets/basket-1",
      "POST /v1/funds-confirmations",
    ]);
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ tppMessages: [] }, 429, { "Retry-After": "0" }) : json({ accounts: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccountList()).resolves.toEqual({ accounts: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "SERVICE_UNAVAILABLE" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAccountList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "SERVICE_UNAVAILABLE" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "UNAUTHORIZED" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAccountList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAccountList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccountList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin escapes", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/accounts")).toThrow("Unsupported protocol");
    const https = new OrchidClient({ baseUrl: "https://bank.example" });
    expect(() => https.buildUrl("//evil.example/v1/accounts")).toThrow("origin mismatch");
  });

  test("rejects CRLF header injection and path traversal", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getAccountList({ headers: { "X-Request-ID": "ok\r\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(() => client.getBalances({ accountId: "../admin" })).toThrow("traversal");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([...SPEC_ENDPOINTS]);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [{ resourceId: "acc-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "get_account_list");
    if (!entry) {
      throw new Error("get_account_list tool missing");
    }
    const result = await entry.handler({ query: { withBalance: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"accounts\":[{\"resourceId\":\"acc-1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("withBalance")).toBe("true");
  });

  test("initiate_payment validates input and maps HTTP failures to tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "FORMAT_ERROR" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("initiate_payment", { paymentService: "payments" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const failure = await server.callTool("initiate_payment", {
      paymentService: "payments",
      paymentProduct: "swiss-sepa-credit-transfers",
      body: { instructedAmount: { amount: "1", currency: "CHF" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_payment_initiation_status handler resolves the payment path", async () => {
    const { fetch, calls } = mockFetch(() => json({ transactionStatus: "ACCP" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_payment_initiation_status", payment);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"transactionStatus\":\"ACCP\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/payments/swiss-sepa-credit-transfers/pay-123/status"
    );
  });

  test("unknown tools return an error result and the catalogue is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
