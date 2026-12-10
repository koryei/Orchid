import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  DittripuraSdkClient,
  OPERATION_PATHS,
  SDK_ENDPOINTS,
  ApiError,
  createClient,
  type OperationId,
} from "../src/client.js";
import {
  CertificateInput,
  MCP_TOOLS,
  createCertificateTool,
  findTool,
  findToolByOperationId,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const PDF_BYTES = "%PDF-1.4\n%%EOF\n";
const BASE_URL = "https://apisetu.gov.in/dittripura/v3";

const REF_NO = "PRTC/2017/84891";
const TOKEN_NO = "B2881A75";

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
  RefNo: REF_NO,
  TokenNo: TOKEN_NO,
};

const BASE_REQUEST = {
  ...BASE_INPUT,
  certificateParameters: { RefNo: REF_NO, TokenNo: TOKEN_NO },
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
    const expected = [
      "/chcer/certificate",
      "/dncer/certificate",
      "/dpcer/certificate",
      "/fslcs/certificate",
      "/grred/certificate",
      "/incer/certificate",
      "/isoal/certificate",
      "/lvcer/certificate",
      "/malcs/certificate",
      "/mpkby/certificate",
      "/obcer/certificate",
      "/ritin/certificate",
      "/rmcer/certificate",
      "/rscer/certificate",
      "/shcer/certificate",
      "/smcer/certificate",
      "/sslcs/certificate",
      "/vrwmi/certificate",
    ];
    expect(SDK_ENDPOINTS.length).toBe(18);
    expect(SDK_ENDPOINTS.map((e) => e.path)).toEqual(expected);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(
      expected.map((p) => p.split("/")[1] as string)
    );
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(OPERATION_PATHS[tool.operationId]);
    }
    expect(findTool("get_income_certificate")?.path).toBe("/incer/certificate");
    expect(findToolByOperationId("vrwmi")?.path).toBe("/vrwmi/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
    expect(findToolByOperationId("nope")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(18);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe(BASE_URL);
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("DittripuraSdkClient", () => {
  test("posts the income certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIncomeCertificate(BASE_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: BASE_INPUT.txnId,
      format: "pdf",
      certificateParameters: { RefNo: REF_NO, TokenNo: TOKEN_NO },
    });
  });

  test("every named method hits its own documented path", async () => {
    const mock = makeFetch(Array.from({ length: 18 }, () => pdfResponse()));
    const client = new DittripuraSdkClient({ fetch: mock.fetch });

    await client.getCharacterCertificate(BASE_REQUEST);
    await client.getDistanceCertificate(BASE_REQUEST);
    await client.getDependencyCertificate(BASE_REQUEST);
    await client.getFoodStuffLicense(BASE_REQUEST);
    await client.getGrievanceRedressal(BASE_REQUEST);
    await client.getIncomeCertificate(BASE_REQUEST);
    await client.getArmLicence(BASE_REQUEST);
    await client.getLandValuationCertificate(BASE_REQUEST);
    await client.getManufacturerLicense(BASE_REQUEST);
    await client.getSmallSavingsAgentLicense(BASE_REQUEST);
    await client.getObcCertificate(BASE_REQUEST);
    await client.getRightToInformation(BASE_REQUEST);
    await client.getMarriageCertificate(BASE_REQUEST);
    await client.getResidenceCertificate(BASE_REQUEST);
    await client.getScstCertificate(BASE_REQUEST);
    await client.getSurvivingMemberCertificate(BASE_REQUEST);
    await client.getSasAgentLicense(BASE_REQUEST);
    await client.getWeightsMeasuresLicense(BASE_REQUEST);

    expect(mock.calls.map((c) => c.url)).toEqual(
      SDK_ENDPOINTS.map((e) => `${DEFAULT_BASE_URL}${e.path}`)
    );
  });

  test("generic call dispatches on the operation id", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const ids: OperationId[] = ["obcer", "shcer"];

    for (const id of ids) {
      await client.call(id, BASE_REQUEST);
    }

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/obcer/certificate`,
      `${DEFAULT_BASE_URL}/shcer/certificate`,
    ]);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getMarriageCertificate({
      ...BASE_REQUEST,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Marriage certificate verification" },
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

    const error = await client.getResidenceCertificate(BASE_REQUEST).catch((err: unknown) => err);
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

    const result = await client.getObcCertificate(BASE_REQUEST);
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

    await client.getScstCertificate(BASE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getIncomeCertificate({ ...BASE_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getIncomeCertificate({ ...BASE_REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getIncomeCertificate({ ...BASE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getIncomeCertificate(BASE_REQUEST)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/dittripura/v3/" });

    await client.getWeightsMeasuresLicense(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/dittripura/v3/vrwmi/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("income tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createCertificateTool(
      { operationId: "incer", name: "get_income_certificate", summary: "Income Certificate" },
      { fetch: mock.fetch }
    );
    const parsed = tool.inputSchema.safeParse(BASE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
  });

  test("every MCP tool handler reaches its endpoint", async () => {
    for (const tool of MCP_TOOLS) {
      const mock = makeFetch([pdfResponse()]);
      const bound = createCertificateTool(
        { operationId: tool.operationId, name: tool.name, summary: tool.description },
        { fetch: mock.fetch }
      );
      const parsed = bound.inputSchema.safeParse(BASE_INPUT);
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;
      await bound.handler(parsed.data);
      expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}${tool.path}`);
    }
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, RefNo: "" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, TokenNo: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createCertificateTool(
      { operationId: "grred", name: "get_grievance_redressal", summary: "Grievance Redressal" },
      { fetch: mock.fetch, baseDelayMs: 1 }
    );

    await expect(tool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
