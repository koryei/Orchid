import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  EDistrictPunjabSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  BirthCertificateInput,
  MCP_TOOLS,
  ObcCertificateInput,
  ScStCertificateInput,
  createMcpTools,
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

const AUTH = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
};

const CONSENT_ARTIFACT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer" },
    dataProvider: { id: "provider" },
    purpose: { description: "Certificate verification" },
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

const REGISTRATION_ID = "BU/2020/12345/1";

const BIRTH_INPUT = {
  ...AUTH,
  RegistrationID: REGISTRATION_ID,
  DOB: "31-12-1980",
};

const OBC_INPUT = {
  ...AUTH,
  DSNNo: "7887",
  Father: "Father Name",
  UID: "123412341234",
  FullName: "Sunil Kumar",
  DOB: "31-12-1980",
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
    expect(SDK_ENDPOINTS.length).toBe(7);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /btcer/certificate",
      "POST /dtcer/certificate",
      "POST /ewcer/certificate",
      "POST /obcer/certificate",
      "POST /racer/certificate",
      "POST /rscer/certificate",
      "POST /shcer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "btcer",
      "dtcer",
      "ewcer",
      "obcer",
      "racer",
      "rscer",
      "shcer",
    ]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_birth_certificate")?.path).toBe("/btcer/certificate");
    expect(findTool("get_death_certificate")?.path).toBe("/dtcer/certificate");
    expect(findTool("get_ews_certificate")?.path).toBe("/ewcer/certificate");
    expect(findTool("get_obc_certificate")?.path).toBe("/obcer/certificate");
    expect(findTool("get_rural_area_certificate")?.path).toBe("/racer/certificate");
    expect(findTool("get_residence_certificate")?.path).toBe("/rscer/certificate");
    expect(findTool("get_sc_st_certificate")?.path).toBe("/shcer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(7);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/edistrictpb/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("EDistrictPunjabSdkClient", () => {
  test("posts the birth certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBirthCertificate({
      ...AUTH,
      certificateParameters: { RegistrationID: REGISTRATION_ID, DOB: BIRTH_INPUT.DOB },
    });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/btcer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("test-api-key");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { RegistrationID: REGISTRATION_ID, DOB: BIRTH_INPUT.DOB },
    });
  });

  test("every certificate operation hits its own path", async () => {
    const mock = makeFetch(Array.from({ length: 7 }, () => pdfResponse()));
    const client = new EDistrictPunjabSdkClient({ fetch: mock.fetch });

    await client.getBirthCertificate({
      ...AUTH,
      certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" },
    });
    await client.getDeathCertificate({
      ...AUTH,
      certificateParameters: { RegistrationID: "R2", DOB: "01-01-1991" },
    });
    await client.getEwsCertificate({ ...AUTH, certificateParameters: { DSN: "1234", DOB: "01-01-1992" } });
    await client.getObcCertificate({
      ...AUTH,
      certificateParameters: { DSNNo: "7887", Father: "F", UID: "123412341234", FullName: "N", DOB: "01-01-1993" },
    });
    await client.getRuralAreaCertificate({ ...AUTH, certificateParameters: { DSN: "5678", DOB: "01-01-1994" } });
    await client.getResidenceCertificate({
      ...AUTH,
      certificateParameters: {
        DSNNo: "2257331",
        FatherName: "F",
        UID: "123412341234",
        FullName: "N",
        DOB: "01-01-1995",
      },
    });
    await client.getScStCertificate({
      ...AUTH,
      certificateParameters: { DSNNo: "5592", Father: "F", UID: "123412341234", FullName: "N", DOB: "01-01-1996" },
    });

    expect(mock.calls.map((c) => c.url)).toEqual(SDK_ENDPOINTS.map((e) => `${DEFAULT_BASE_URL}${e.path}`));
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getBirthCertificate({
      ...AUTH,
      certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" },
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
      .getBirthCertificate({ ...AUTH, certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" } })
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

    const result = await client.getBirthCertificate({
      ...AUTH,
      certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" },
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

    await client.getDeathCertificate({ ...AUTH, certificateParameters: { RegistrationID: "R2", DOB: "01-01-1991" } });
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const parameters = { RegistrationID: "R1", DOB: "01-01-1990" };

    await expect(
      client.getBirthCertificate({ ...AUTH, apiKey: "", certificateParameters: parameters })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getBirthCertificate({ ...AUTH, clientId: "", certificateParameters: parameters })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty required certificate parameter", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getBirthCertificate({ ...AUTH, certificateParameters: { RegistrationID: "", DOB: "01-01-1990" } })
    ).rejects.toThrow("certificateParameters.RegistrationID is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getBirthCertificate({
        ...AUTH,
        apiKey: "k\r\nX-Injected: 1",
        certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" },
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getBirthCertificate({ ...AUTH, certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" } })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/edistrictpb/v3/" });

    await client.getRuralAreaCertificate({ ...AUTH, certificateParameters: { DSN: "1234", DOB: "01-01-1990" } });
    expect(mock.calls[0]?.url).toBe("https://example.test/edistrictpb/v3/racer/certificate");
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(
      client.getBirthCertificate({ ...AUTH, certificateParameters: { RegistrationID: "R1", DOB: "01-01-1990" } })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("birth tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = findTool("get_birth_certificate");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse(BIRTH_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(mock.calls.length).toBe(0);
    const wired = createMcpTools({ fetch: mock.fetch }).find((t) => t.name === "get_birth_certificate");
    expect(wired).toBeDefined();
    if (!wired) return;

    const result = await wired.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/btcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual({
      RegistrationID: REGISTRATION_ID,
      DOB: BIRTH_INPUT.DOB,
    });
  });

  test("OBC tool forwards every required parameter", async () => {
    const mock = makeFetch([pdfResponse()]);
    const parsed = ObcCertificateInput.safeParse(OBC_INPUT);
    expect(parsed.success).toBe(true);

    const handler = createMcpTools({ fetch: mock.fetch }).find((t) => t.name === "get_obc_certificate");
    expect(handler).toBeDefined();
    if (!handler) return;

    await handler.handler(OBC_INPUT);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/obcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual({
      DSNNo: "7887",
      Father: "Father Name",
      UID: "123412341234",
      FullName: "Sunil Kumar",
      DOB: "31-12-1980",
    });
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(BirthCertificateInput.safeParse({ ...BIRTH_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(BirthCertificateInput.safeParse({ ...BIRTH_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    expect(BirthCertificateInput.safeParse({ ...BIRTH_INPUT, unexpected: true }).success).toBe(false);
    expect(BirthCertificateInput.safeParse({ ...BIRTH_INPUT, apiKey: "" }).success).toBe(false);
    expect(BirthCertificateInput.safeParse({ ...BIRTH_INPUT, RegistrationID: "" }).success).toBe(false);
    expect(
      ScStCertificateInput.safeParse({
        ...AUTH,
        DSNNo: "5592",
        Father: "F",
        UID: "123412341234",
        FullName: "N",
        DOB: "31-12-1980",
      }).success
    ).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createMcpTools({ fetch: mock.fetch, baseDelayMs: 1 }).find(
      (t) => t.name === "get_birth_certificate"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(tool.handler(BIRTH_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
