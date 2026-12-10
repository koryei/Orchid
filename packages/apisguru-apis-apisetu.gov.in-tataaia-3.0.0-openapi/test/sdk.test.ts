import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TataaiaSdkClient,
  createClient,
} from "../src/client.js";
import {
  LifeInsurancePolicyInput,
  MCP_TOOLS,
  PremiumReceiptInput,
  createLifeInsurancePolicyTool,
  createPremiumReceiptTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const PDF_BYTES = "%PDF-1.4\n%%EOF\n";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const LIFE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  FullName: "Sunil Kumar",
  UDF1: "C000000013",
  UDF2: "21-11-2006",
};

const PREMIUM_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  FullName: "Sunil Kumar",
  PI_POLICYNBR: "C000000217",
  PI_DOB: "28-01-2016",
  PI_FIN_YEAR: "Current Year",
};

const CONSENT_ARTIFACT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer" },
    dataProvider: { id: "provider" },
    purpose: { description: "Insurance policy verification" },
    user: { idType: "MOBILE", idNumber: "9876543210", mobile: "9876543210", email: "a@b.c" },
    data: { id: "data-id" },
    permission: {
      access: "read",
      dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-01-31T00:00:00.000Z" },
      frequency: { unit: "MONTH", value: 1, repeats: 1 },
    },
  },
  signature: { signature: "signed" },
};

function pdfResponse(body = PDF_BYTES, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/pdf" } });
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
    return queue.shift() ?? jsonResponse({ error: "unexpected_call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /licer/certificate",
      "POST /prcpt/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["licer", "prcpt"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_life_insurance_policy_certificate")?.path).toBe("/licer/certificate");
    expect(findTool("get_premium_receipt_certificate")?.path).toBe("/prcpt/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/tataaia/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("TataaiaSdkClient", () => {
  test("posts the life insurance policy request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLifeInsurancePolicyCertificate({
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
    });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/licer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { FullName: "Sunil Kumar", UDF1: "C000000013", UDF2: "21-11-2006" },
    });
  });

  test("premium receipt operation hits its own path", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = new TataaiaSdkClient({ fetch: mock.fetch });

    await client.getPremiumReceiptCertificate({
      apiKey: PREMIUM_INPUT.apiKey,
      clientId: PREMIUM_INPUT.clientId,
      txnId: PREMIUM_INPUT.txnId,
      format: PREMIUM_INPUT.format,
      certificateParameters: {
        FullName: PREMIUM_INPUT.FullName,
        PI_POLICYNBR: PREMIUM_INPUT.PI_POLICYNBR,
        PI_DOB: PREMIUM_INPUT.PI_DOB,
        PI_FIN_YEAR: PREMIUM_INPUT.PI_FIN_YEAR,
      },
    });
    await client.getLifeInsurancePolicyCertificate({
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
    });

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/prcpt/certificate`,
      `${DEFAULT_BASE_URL}/licer/certificate`,
    ]);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getLifeInsurancePolicyCertificate({
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
      consentArtifact: CONSENT_ARTIFACT,
    });

    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("parses the JSON error envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .getPremiumReceiptCertificate({
        apiKey: PREMIUM_INPUT.apiKey,
        clientId: PREMIUM_INPUT.clientId,
        txnId: PREMIUM_INPUT.txnId,
        format: PREMIUM_INPUT.format,
        certificateParameters: {
          FullName: PREMIUM_INPUT.FullName,
          PI_POLICYNBR: PREMIUM_INPUT.PI_POLICYNBR,
          PI_DOB: PREMIUM_INPUT.PI_DOB,
          PI_FIN_YEAR: PREMIUM_INPUT.PI_FIN_YEAR,
        },
      })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({
      error: "record_not_found",
      errorDescription: "No record found",
    });
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_authentication" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.getLifeInsurancePolicyCertificate({
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
    });
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await client.getLifeInsurancePolicyCertificate({
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
    });
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const base = {
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
    };

    await expect(client.getLifeInsurancePolicyCertificate({ ...base, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getLifeInsurancePolicyCertificate({ ...base, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    await expect(client.getLifeInsurancePolicyCertificate({ ...base, txnId: "" })).rejects.toThrow(
      "txnId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getLifeInsurancePolicyCertificate({
        apiKey: "k\r\nX-Injected: 1",
        clientId: LIFE_INPUT.clientId,
        txnId: LIFE_INPUT.txnId,
        format: LIFE_INPUT.format,
        certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getLifeInsurancePolicyCertificate({
        apiKey: LIFE_INPUT.apiKey,
        clientId: LIFE_INPUT.clientId,
        txnId: LIFE_INPUT.txnId,
        format: LIFE_INPUT.format,
        certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
      })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/tataaia/v3/" });

    await client.getLifeInsurancePolicyCertificate({
      apiKey: LIFE_INPUT.apiKey,
      clientId: LIFE_INPUT.clientId,
      txnId: LIFE_INPUT.txnId,
      format: LIFE_INPUT.format,
      certificateParameters: { FullName: LIFE_INPUT.FullName, UDF1: LIFE_INPUT.UDF1, UDF2: LIFE_INPUT.UDF2 },
    });
    expect(mock.calls[0]?.url).toBe("https://example.test/tataaia/v3/licer/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("life policy tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createLifeInsurancePolicyTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(LIFE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/licer/certificate`);
  });

  test("premium receipt tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createPremiumReceiptTool({ fetch: mock.fetch });
    const result = await tool.handler(PREMIUM_INPUT);
    expect(result.status).toBe(200);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.certificateParameters).toEqual({
      FullName: "Sunil Kumar",
      PI_POLICYNBR: "C000000217",
      PI_DOB: "28-01-2016",
      PI_FIN_YEAR: "Current Year",
    });
  });

  test("schemas reject invalid input", () => {
    expect(LifeInsurancePolicyInput.safeParse({ ...LIFE_INPUT, txnId: "nope" }).success).toBe(false);
    expect(LifeInsurancePolicyInput.safeParse({ ...LIFE_INPUT, format: "xml" }).success).toBe(false);
    expect(LifeInsurancePolicyInput.safeParse({ ...LIFE_INPUT, unexpected: true }).success).toBe(false);
    expect(LifeInsurancePolicyInput.safeParse({ ...LIFE_INPUT, apiKey: "" }).success).toBe(false);
    expect(LifeInsurancePolicyInput.safeParse({ ...LIFE_INPUT, UDF1: "" }).success).toBe(false);
    expect(PremiumReceiptInput.safeParse({ ...PREMIUM_INPUT, PI_FIN_YEAR: "" }).success).toBe(false);
    expect(PremiumReceiptInput.safeParse(PREMIUM_INPUT).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createLifeInsurancePolicyTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(LIFE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
