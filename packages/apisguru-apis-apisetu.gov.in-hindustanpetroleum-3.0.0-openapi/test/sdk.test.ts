import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  HindustanPetroleumClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  LpgSubscriptionVoucherInput,
  MCP_TOOLS,
  createLpgSubscriptionVoucherTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const PDF_BYTES = "%PDF-1.4 mock HPCL LPG subscription voucher";

const PARAMS = {
  LPGId: "21100668300009481",
  SVNo: "1010935",
  UID: "123412341234",
  FullName: "Sunil Kumar",
  DOB: "31-12-1980",
  GENDER: "M" as const,
};

function pdfResponse(body = PDF_BYTES, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/pdf", ...headers },
  });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const CONSENT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer-1" },
    dataProvider: { id: "provider-1" },
    purpose: { description: "LPG voucher verification" },
    user: { idType: "mobile", idNumber: "9999999999", mobile: "9999999999", email: "a@b.c" },
    data: { id: "data-1" },
    permission: {
      access: "store",
      dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-12-31T00:00:00.000Z" },
      frequency: { unit: "DAY", value: 1, repeats: 1 },
    },
  },
  signature: { signature: "signed" },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /lpgsv/certificate", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/lpgsv/certificate");
    expect(endpoint?.operationId).toBe("lpgsv");

    const tool = MCP_TOOLS.find(
      (entry) => entry.method === "POST" && entry.path === "/lpgsv/certificate"
    );
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_lpg_subscription_voucher")?.path).toBe("/lpgsv/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/hindustanpetroleum/v3");
  });
});

describe("HindustanPetroleumClient", () => {
  test("posts the voucher request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchLpgSubscriptionVoucher(
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS },
      { apiKey: "key-1", clientId: "client-1" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/lpgsv/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
  });

  test("lpgsv alias delegates and honours a custom base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new HindustanPetroleumClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v3/",
    });
    const result = await client.lpgsv({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe("https://example.test/v3/lpgsv/certificate");
  });

  test("sends the consent artifact when provided and parses a JSON response", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchLpgSubscriptionVoucher(
      { txnId: TXN_ID, format: "pdf", consentArtifact: CONSENT },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.json).toEqual({ certificate: "data" });
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe(CONSENT.consent.consentId);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchLpgSubscriptionVoucher(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 then 502 before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.fetchLpgSubscriptionVoucher(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .fetchLpgSubscriptionVoucher({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects missing credentials or txnId before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.fetchLpgSubscriptionVoucher({ txnId: TXN_ID, format: "pdf" }, { apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.fetchLpgSubscriptionVoucher({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    await expect(
      client.fetchLpgSubscriptionVoucher({ txnId: "", format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.fetchLpgSubscriptionVoucher(
        { txnId: TXN_ID, format: "pdf" },
        { apiKey: "k\r\nX-Injected: 1", clientId: "c" }
      )
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(
      client.fetchLpgSubscriptionVoucher({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_lpg_subscription_voucher handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createLpgSubscriptionVoucherTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.certificateParameters).toEqual(PARAMS);
  });

  test("schema rejects a non-uuid transaction id, bad DOB and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(LpgSubscriptionVoucherInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(LpgSubscriptionVoucherInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(
      false
    );
    expect(
      LpgSubscriptionVoucherInput.safeParse({
        ...base,
        txnId: TXN_ID,
        certificateParameters: { ...PARAMS, DOB: "1980-12-31" },
      }).success
    ).toBe(false);
    expect(
      LpgSubscriptionVoucherInput.safeParse({
        ...base,
        txnId: TXN_ID,
        certificateParameters: { ...PARAMS, GENDER: "X" },
      }).success
    ).toBe(false);
    expect(LpgSubscriptionVoucherInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createLpgSubscriptionVoucherTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
