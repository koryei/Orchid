import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  DitchSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  IncomeCertificateInput,
  MCP_TOOLS,
  SeniorCitizenCertificateInput,
  createIncomeCertificateTool,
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
const APP_PARAMS = { APPNO: "AUTINCTEHC-2015-3", CERTNO: "TEHC-INCOME-2015-1" };
const SENIOR_PARAMS = { CERTNO: "DSW-SWIDCSNC-2001-100", DOB: "31-12-1980" };

const CREDENTIALS = { apiKey: "test-api-key", clientId: "test-client-id", txnId: TXN_ID, format: "pdf" as const };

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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /incer/certificate",
      "POST /rmcer/certificate",
      "POST /rscer/certificate",
      "POST /sicrd/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["incer", "rmcer", "rscer", "sicrd"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_income_certificate")?.path).toBe("/incer/certificate");
    expect(findTool("get_marriage_certificate")?.path).toBe("/rmcer/certificate");
    expect(findTool("get_residence_certificate")?.path).toBe("/rscer/certificate");
    expect(findTool("get_senior_citizen_certificate")?.path).toBe("/sicrd/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(4);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/ditch/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("DitchSdkClient", () => {
  test("posts the income certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIncomeCertificate({ ...CREDENTIALS, certificateParameters: APP_PARAMS });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("test-api-key");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: APP_PARAMS,
    });
  });

  test("marriage, residence and senior citizen operations hit their own paths", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse(), pdfResponse()]);
    const client = new DitchSdkClient({ fetch: mock.fetch });

    await client.getMarriageCertificate({ ...CREDENTIALS, certificateParameters: APP_PARAMS });
    await client.getResidenceCertificate({ ...CREDENTIALS, certificateParameters: APP_PARAMS });
    await client.getSeniorCitizenCertificate({
      ...CREDENTIALS,
      certificateParameters: SENIOR_PARAMS,
    });

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/rmcer/certificate`,
      `${DEFAULT_BASE_URL}/rscer/certificate`,
      `${DEFAULT_BASE_URL}/sicrd/certificate`,
    ]);
    expect(JSON.parse(mock.calls[2]?.body ?? "{}").certificateParameters).toEqual(SENIOR_PARAMS);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getIncomeCertificate({
      ...CREDENTIALS,
      certificateParameters: APP_PARAMS,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Income certificate verification" },
          user: { idType: "MOBILE", idNumber: "9876543210", mobile: "9876543210", email: "a@b.c" },
          data: { id: "data-id" },
          permission: {
            access: "read",
            dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-01-31T00:00:00.000Z" },
            frequency: { unit: "MONTH", value: 1, repeats: 1 },
          },
        },
        signature: { signature: "signed" },
      },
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
      .getIncomeCertificate({ ...CREDENTIALS, certificateParameters: APP_PARAMS })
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

    const result = await client.getIncomeCertificate({
      ...CREDENTIALS,
      certificateParameters: APP_PARAMS,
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

    await client.getResidenceCertificate({ ...CREDENTIALS, certificateParameters: APP_PARAMS });
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getIncomeCertificate({ ...CREDENTIALS, apiKey: "", certificateParameters: APP_PARAMS })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getIncomeCertificate({ ...CREDENTIALS, clientId: "", certificateParameters: APP_PARAMS })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getIncomeCertificate({
        ...CREDENTIALS,
        apiKey: "k\r\nX-Injected: 1",
        certificateParameters: APP_PARAMS,
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getIncomeCertificate({ ...CREDENTIALS, certificateParameters: APP_PARAMS })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/ditch/v3/" });

    await client.getSeniorCitizenCertificate({ ...CREDENTIALS, certificateParameters: SENIOR_PARAMS });
    expect(mock.calls[0]?.url).toBe("https://example.test/ditch/v3/sicrd/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("income tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createIncomeCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...CREDENTIALS, certificateParameters: APP_PARAMS });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(
      IncomeCertificateInput.safeParse({ ...CREDENTIALS, txnId: "nope", certificateParameters: APP_PARAMS })
        .success
    ).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(
      IncomeCertificateInput.safeParse({ ...CREDENTIALS, format: "xml", certificateParameters: APP_PARAMS })
        .success
    ).toBe(false);
  });

  test("schema rejects unknown properties and empty credentials", () => {
    expect(
      IncomeCertificateInput.safeParse({
        ...CREDENTIALS,
        certificateParameters: APP_PARAMS,
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      IncomeCertificateInput.safeParse({ ...CREDENTIALS, apiKey: "", certificateParameters: APP_PARAMS })
        .success
    ).toBe(false);
    expect(
      IncomeCertificateInput.safeParse({
        ...CREDENTIALS,
        certificateParameters: { APPNO: "", CERTNO: "x" },
      }).success
    ).toBe(false);
  });

  test("senior citizen schema requires DOB and rejects foreign parameters", () => {
    expect(
      SeniorCitizenCertificateInput.safeParse({ ...CREDENTIALS, certificateParameters: SENIOR_PARAMS })
        .success
    ).toBe(true);
    expect(
      SeniorCitizenCertificateInput.safeParse({
        ...CREDENTIALS,
        certificateParameters: { CERTNO: "x" },
      }).success
    ).toBe(false);
    expect(
      SeniorCitizenCertificateInput.safeParse({
        ...CREDENTIALS,
        certificateParameters: { ...SENIOR_PARAMS, APPNO: "y" },
      }).success
    ).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createIncomeCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ ...CREDENTIALS, certificateParameters: APP_PARAMS })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
