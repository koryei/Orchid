import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TransportSdkClient,
  ApiError,
  createClient,
  type CertificateRequest,
  type DrivingLicenseParameters,
  type VehicleCertificateParameters,
  type VehicleRegistrationParameters,
} from "../src/client.js";
import {
  DrivingLicenseCertificateInput,
  MCP_TOOLS,
  VehicleInsuranceCertificateInput,
  createDrivingLicenseCertificateTool,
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
const REG_NO = "DL01AA0101";
const CHASSIS_NO = "MBLKC12EFBGJ08420";
const AADHAAR = "123412341234";
const NAME = "Sunil Kumar";

const AUTH = { apiKey: "test-api-key", clientId: "test-client-id", txnId: TXN_ID };

const DL_PARAMS: DrivingLicenseParameters = {
  dlno: "TN0119920009646",
  UID: AADHAAR,
  FullName: NAME,
  DOB: "31-12-1980",
};

const VEHICLE_PARAMS: VehicleCertificateParameters = {
  reg_no: REG_NO,
  swd_name: "Person Name",
  chasis_no: CHASSIS_NO,
  UID: AADHAAR,
  FullName: NAME,
};

const REGISTRATION_PARAMS: VehicleRegistrationParameters = {
  reg_no: REG_NO,
  chasis_no: CHASSIS_NO,
  UID: AADHAAR,
  FullName: NAME,
};

const DL_REQUEST: CertificateRequest<DrivingLicenseParameters> = {
  ...AUTH,
  format: "xml",
  certificateParameters: DL_PARAMS,
};

const VEHICLE_REQUEST: CertificateRequest<VehicleCertificateParameters> = {
  ...AUTH,
  format: "pdf",
  certificateParameters: VEHICLE_PARAMS,
};

const REGISTRATION_REQUEST: CertificateRequest<VehicleRegistrationParameters> = {
  ...AUTH,
  format: "xml",
  certificateParameters: REGISTRATION_PARAMS,
};

const DL_INPUT = { ...AUTH, format: "xml" as const, ...DL_PARAMS };

function pdfResponse(body = PDF_BYTES, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/pdf" } });
}

function xmlResponse(body = "<Certificate/>"): Response {
  return new Response(body, { status: 200, headers: { "Content-Type": "application/xml" } });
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
    expect(SDK_ENDPOINTS.length).toBe(5);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /drvlc/certificate",
      "POST /fitcer/certificate",
      "POST /rvcer/certificate",
      "POST /vhinsc/certificate",
      "POST /vhtax/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "drvlc",
      "fitcer",
      "rvcer",
      "vhinsc",
      "vhtax",
    ]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_driving_license_certificate")?.path).toBe("/drvlc/certificate");
    expect(findTool("get_fitness_certificate")?.path).toBe("/fitcer/certificate");
    expect(findTool("get_vehicle_registration_certificate")?.path).toBe("/rvcer/certificate");
    expect(findTool("get_vehicle_insurance_certificate")?.path).toBe("/vhinsc/certificate");
    expect(findTool("get_vehicle_tax_receipt")?.path).toBe("/vhtax/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(5);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/transport/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("TransportSdkClient", () => {
  test("posts the driving license request with auth headers", async () => {
    const mock = makeFetch([xmlResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDrivingLicenseCertificate(DL_REQUEST);

    expect(result.contentType).toBe("application/xml");
    expect(result.text).toBe("<Certificate/>");
    expect(result.status).toBe(200);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/drvlc/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: DL_PARAMS,
    });
  });

  test("fitness, insurance and tax operations hit their own paths", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse(), pdfResponse()]);
    const client = new TransportSdkClient({ fetch: mock.fetch });

    await client.getFitnessCertificate(VEHICLE_REQUEST);
    await client.getVehicleInsuranceCertificate(VEHICLE_REQUEST);
    await client.getVehicleTaxReceipt(VEHICLE_REQUEST);

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/fitcer/certificate`,
      `${DEFAULT_BASE_URL}/vhinsc/certificate`,
      `${DEFAULT_BASE_URL}/vhtax/certificate`,
    ]);
  });

  test("vehicle registration posts the registration parameters", async () => {
    const mock = makeFetch([xmlResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getVehicleRegistrationCertificate(REGISTRATION_REQUEST);

    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rvcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: REGISTRATION_PARAMS,
    });
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getVehicleInsuranceCertificate({
      ...VEHICLE_REQUEST,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Transport certificate verification" },
          user: { idType: "MOBILE", idNumber: AADHAAR, mobile: "9876543210", email: "a@b.c" },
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

  test("parses the JSON error envelope without retrying a 404", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getDrivingLicenseCertificate(DL_REQUEST).catch((err: unknown) => err);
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

    const result = await client.getVehicleTaxReceipt(VEHICLE_REQUEST);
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

    await client.getFitnessCertificate(VEHICLE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getFitnessCertificate({ ...VEHICLE_REQUEST, apiKey: "" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getFitnessCertificate({ ...VEHICLE_REQUEST, clientId: "" })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getFitnessCertificate({ ...VEHICLE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getFitnessCertificate(VEHICLE_REQUEST)).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/transport/v3/" });

    await client.getVehicleTaxReceipt(VEHICLE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/transport/v3/vhtax/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("driving license tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([xmlResponse()]);
    const tool = createDrivingLicenseCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(DL_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/drvlc/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual(DL_PARAMS);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(DrivingLicenseCertificateInput.safeParse({ ...DL_INPUT, txnId: "nope" }).success).toBe(
      false
    );
  });

  test("schema rejects an unsupported format", () => {
    expect(DrivingLicenseCertificateInput.safeParse({ ...DL_INPUT, format: "json" }).success).toBe(
      false
    );
    const insuranceInput = { ...AUTH, format: "xml", ...VEHICLE_PARAMS };
    expect(VehicleInsuranceCertificateInput.safeParse(insuranceInput).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    expect(DrivingLicenseCertificateInput.safeParse({ ...DL_INPUT, unexpected: true }).success).toBe(
      false
    );
    expect(DrivingLicenseCertificateInput.safeParse({ ...DL_INPUT, apiKey: "" }).success).toBe(false);
    expect(DrivingLicenseCertificateInput.safeParse({ ...DL_INPUT, dlno: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createDrivingLicenseCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(DL_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
