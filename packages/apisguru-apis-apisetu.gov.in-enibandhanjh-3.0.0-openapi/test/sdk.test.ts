import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  EnibandhanSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RegisteredDeedInput,
  RegistryRecordInput,
  createMarriageCertificateTool,
  createRegisteredDeedTool,
  createRorRegisterTwoTool,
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
const FULL_NAME = "Sunil Kumar";

const DEED_PARAMS = {
  final_doc_reg_no: "2019/RANR/1234/BK1/1234",
  UID: "123412341234",
  FullName: FULL_NAME,
};

const RECORD_PARAMS = {
  sro_id: "Barhi",
  yr: "2019",
  regno: "1",
  FullName: FULL_NAME,
};

const DEED_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  ...DEED_PARAMS,
};

const RECORD_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  ...RECORD_PARAMS,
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

const CONSENT_ARTIFACT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer" },
    dataProvider: { id: "provider" },
    purpose: { description: "Registered deed verification" },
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

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(3);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /rdcer/certificate",
      "POST /regrii/certificate",
      "POST /rmcer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["rdcer", "regrii", "rmcer"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_marriage_certificate")?.path).toBe("/rmcer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(3);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/enibandhanjh/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("EnibandhanSdkClient", () => {
  test("posts the registered deed request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRegisteredDeedCertificate({
      apiKey: "test-api-key",
      clientId: "test-client-id",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEED_PARAMS,
    });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/rdcer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEED_PARAMS,
    });
  });

  test("routes the ROR Register 2 and Marriage Certificate operations", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = new EnibandhanSdkClient({ fetch: mock.fetch });

    await client.getRorRegisterTwoCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: RECORD_PARAMS,
    });
    await client.getMarriageCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: RECORD_PARAMS,
    });

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/regrii/certificate`,
      `${DEFAULT_BASE_URL}/rmcer/certificate`,
    ]);
    expect(JSON.parse(mock.calls[1]?.body ?? "{}").certificateParameters).toEqual(RECORD_PARAMS);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getMarriageCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: RECORD_PARAMS,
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
      .getRorRegisterTwoCertificate({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: RECORD_PARAMS,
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

    const result = await client.getRegisteredDeedCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEED_PARAMS,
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

    await client.getMarriageCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: RECORD_PARAMS,
    });
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const request = {
      txnId: TXN_ID,
      format: "pdf" as const,
      certificateParameters: DEED_PARAMS,
    };

    await expect(
      client.getRegisteredDeedCertificate({ ...request, apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getRegisteredDeedCertificate({ ...request, apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getRegisteredDeedCertificate({
        apiKey: "k\r\nX-Injected: 1",
        clientId: "c",
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: DEED_PARAMS,
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getMarriageCertificate({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: RECORD_PARAMS,
      })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new EnibandhanSdkClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/enibandhanjh/v3/",
    });

    await client.getRorRegisterTwoCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: RECORD_PARAMS,
    });
    expect(mock.calls[0]?.url).toBe("https://example.test/enibandhanjh/v3/regrii/certificate");
  });

  test("rejects an empty transaction id and an unsupported format", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getRegisteredDeedCertificate({
        apiKey: "k",
        clientId: "c",
        txnId: "",
        format: "pdf",
        certificateParameters: DEED_PARAMS,
      })
    ).rejects.toThrow("txnId is required");

    await expect(
      client.getRegisteredDeedCertificate({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "xml" as "pdf",
        certificateParameters: DEED_PARAMS,
      })
    ).rejects.toThrow("format must be pdf");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("registered deed tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createRegisteredDeedTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(DEED_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rdcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual(DEED_PARAMS);
  });

  test("ROR Register 2 and marriage tools hit their own paths", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const ror = createRorRegisterTwoTool({ fetch: mock.fetch });
    const marriage = createMarriageCertificateTool({ fetch: mock.fetch });

    await ror.handler(RECORD_INPUT);
    await marriage.handler(RECORD_INPUT);

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/regrii/certificate`,
      `${DEFAULT_BASE_URL}/rmcer/certificate`,
    ]);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, txnId: "nope" }).success).toBe(false);
    expect(RegistryRecordInput.safeParse({ ...RECORD_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, format: "xml" }).success).toBe(false);
    expect(RegistryRecordInput.safeParse({ ...RECORD_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, unexpected: true }).success).toBe(false);
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, apiKey: "" }).success).toBe(false);
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, UID: "" }).success).toBe(false);
    expect(RegistryRecordInput.safeParse({ ...RECORD_INPUT, sro_id: "" }).success).toBe(false);
    expect(RegistryRecordInput.safeParse({ ...RECORD_INPUT, regno: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createMarriageCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(RECORD_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
