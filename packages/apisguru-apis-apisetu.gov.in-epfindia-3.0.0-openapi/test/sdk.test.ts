import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  EpfindiaSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PensionCertificateInput,
  SchemeCertificateInput,
  UanCardInput,
  createPensionCertificateTool,
  createSchemeCertificateTool,
  createUanCardTool,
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
const DOB = "31-12-1980";

const BASE = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
};

const SCHEME_REQUEST = {
  ...BASE,
  certificateParameters: { SCNO: "APSID00040466", FullName: "Sunil Kumar", DOB },
};

const PENSION_REQUEST = {
  ...BASE,
  certificateParameters: { PPONO: "DLCPM00052882", DOB },
};

const UAN_REQUEST = {
  ...BASE,
  certificateParameters: { UAN: "10000003577", DOB },
};

const SCHEME_INPUT = {
  ...BASE,
  SCNO: "APSID00040466",
  FullName: "Sunil Kumar",
  DOB,
};

const PENSION_INPUT = { ...BASE, PPONO: "DLCPM00052882", DOB };
const UAN_INPUT = { ...BASE, UAN: "10000003577", DOB };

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
    expect(SDK_ENDPOINTS.length).toBe(3);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /epfsc/certificate",
      "POST /pecer/certificate",
      "POST /uncrd/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["epfsc", "pecer", "uncrd"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_scheme_certificate")?.path).toBe("/epfsc/certificate");
    expect(findTool("get_pension_certificate")?.path).toBe("/pecer/certificate");
    expect(findTool("get_uan_card")?.path).toBe("/uncrd/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(3);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/epfindia/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("EpfindiaSdkClient", () => {
  test("posts the scheme certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSchemeCertificate(SCHEME_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/epfsc/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: BASE.txnId,
      format: "pdf",
      certificateParameters: { SCNO: "APSID00040466", FullName: "Sunil Kumar", DOB },
    });
  });

  test("pension and UAN operations hit their own paths", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = new EpfindiaSdkClient({ fetch: mock.fetch });

    await client.getPensionCertificate(PENSION_REQUEST);
    await client.getUanCard(UAN_REQUEST);

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/pecer/certificate`,
      `${DEFAULT_BASE_URL}/uncrd/certificate`,
    ]);
    expect(JSON.parse(mock.calls[1]?.body ?? "{}").certificateParameters).toEqual({
      UAN: "10000003577",
      DOB,
    });
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getUanCard({
      ...UAN_REQUEST,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "UAN card verification" },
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

    const error = await client.getSchemeCertificate(SCHEME_REQUEST).catch((err: unknown) => err);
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

    const result = await client.getPensionCertificate(PENSION_REQUEST);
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

    await client.getUanCard(UAN_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSchemeCertificate({ ...SCHEME_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getSchemeCertificate({ ...SCHEME_REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getSchemeCertificate({ ...SCHEME_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getSchemeCertificate(SCHEME_REQUEST)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/epfindia/v3/" });

    await client.getUanCard(UAN_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/epfindia/v3/uncrd/certificate");
  });

  test("decodes a JSON success body into text", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "ok" })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.getSchemeCertificate(SCHEME_REQUEST);
    expect(result.contentType).toContain("application/json");
    expect(JSON.parse(result.text)).toEqual({ certificate: "ok" });
  });
});

describe("MCP tool handlers", () => {
  test("scheme tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createSchemeCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(SCHEME_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/epfsc/certificate`);
  });

  test("every tool handler dispatches to its declared endpoint", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse(), pdfResponse()]);
    const scheme = createSchemeCertificateTool({ fetch: mock.fetch });
    const pension = createPensionCertificateTool({ fetch: mock.fetch });
    const uan = createUanCardTool({ fetch: mock.fetch });

    expect(scheme.inputSchema.safeParse(SCHEME_INPUT).success).toBe(true);
    expect(pension.inputSchema.safeParse(PENSION_INPUT).success).toBe(true);
    expect(uan.inputSchema.safeParse(UAN_INPUT).success).toBe(true);

    await scheme.handler(SCHEME_INPUT);
    await pension.handler(PENSION_INPUT);
    await uan.handler(UAN_INPUT);

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/epfsc/certificate`,
      `${DEFAULT_BASE_URL}/pecer/certificate`,
      `${DEFAULT_BASE_URL}/uncrd/certificate`,
    ]);
  });

  test("schemas reject a non-UUID transaction id", () => {
    expect(SchemeCertificateInput.safeParse({ ...SCHEME_INPUT, txnId: "nope" }).success).toBe(false);
    expect(PensionCertificateInput.safeParse({ ...PENSION_INPUT, txnId: "nope" }).success).toBe(false);
    expect(UanCardInput.safeParse({ ...UAN_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schemas reject an unsupported format", () => {
    expect(SchemeCertificateInput.safeParse({ ...SCHEME_INPUT, format: "xml" }).success).toBe(false);
    expect(UanCardInput.safeParse({ ...UAN_INPUT, format: "json" }).success).toBe(false);
  });

  test("schemas reject unknown properties and empty fields", () => {
    expect(SchemeCertificateInput.safeParse({ ...SCHEME_INPUT, unexpected: true }).success).toBe(false);
    expect(SchemeCertificateInput.safeParse({ ...SCHEME_INPUT, apiKey: "" }).success).toBe(false);
    expect(SchemeCertificateInput.safeParse({ ...SCHEME_INPUT, SCNO: "" }).success).toBe(false);
    expect(PensionCertificateInput.safeParse({ ...PENSION_INPUT, PPONO: "" }).success).toBe(false);
    expect(UanCardInput.safeParse({ ...UAN_INPUT, DOB: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createSchemeCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(SCHEME_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
