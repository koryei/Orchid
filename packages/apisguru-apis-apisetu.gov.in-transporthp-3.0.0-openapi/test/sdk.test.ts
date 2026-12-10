import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  ApiError,
  TransportHpSdkClient,
  createClient,
} from "../src/client.js";
import {
  DrivingLicenseInput,
  MCP_TOOLS,
  VehicleRegistrationInput,
  createDrivingLicenseTool,
  createVehicleRegistrationTool,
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

const DL_PARAMS = {
  dlno: "DL01/2009/236543",
  UID: "123412341234",
  FullName: "Sunil Kumar",
  DOB: "31-12-1980",
};

const RC_PARAMS = {
  reg_no: "DL01AA0101",
  chasis_no: "MBLKC12EFBGJ08420",
  UID: "123412341234",
  FullName: "Sunil Kumar",
};

const DL_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  ...DL_PARAMS,
};

const RC_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  ...RC_PARAMS,
};

const DL_REQUEST = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  certificateParameters: DL_PARAMS,
};

const RC_REQUEST = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "xml" as const,
  certificateParameters: RC_PARAMS,
};

function pdfResponse(body = PDF_BYTES, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/pdf" } });
}

function xmlResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/xml" } });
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
      "POST /drvlc/certificate",
      "POST /rvcer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["drvlc", "rvcer"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_driving_license_certificate")?.path).toBe("/drvlc/certificate");
    expect(findTool("get_vehicle_registration_certificate")?.path).toBe("/rvcer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/transporthp/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("TransportHpSdkClient", () => {
  test("posts the driving license request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDrivingLicenseCertificate(DL_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/drvlc/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DL_PARAMS,
    });
  });

  test("posts the vehicle registration request and decodes XML", async () => {
    const mock = makeFetch([xmlResponse("<Certificate><type>RVCER</type></Certificate>")]);
    const client = new TransportHpSdkClient({ fetch: mock.fetch });
    const result = await client.getVehicleRegistrationCertificate(RC_REQUEST);

    expect(result.contentType).toBe("application/xml");
    expect(result.text).toBe("<Certificate><type>RVCER</type></Certificate>");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rvcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: RC_PARAMS,
    });
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getDrivingLicenseCertificate({
      ...DL_REQUEST,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Driving license verification" },
          user: {
            idType: "AADHAAR",
            idNumber: DL_PARAMS.UID,
            mobile: "9876543210",
            email: "a@b.c",
          },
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
      .getDrivingLicenseCertificate(DL_REQUEST)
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

    const result = await client.getDrivingLicenseCertificate(DL_REQUEST);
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

    await client.getVehicleRegistrationCertificate(RC_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("gives up after exhausting retries on a 504", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const error = await client
      .getVehicleRegistrationCertificate(RC_REQUEST)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(mock.calls.length).toBe(3);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getDrivingLicenseCertificate(DL_REQUEST)).rejects.toThrow("aborted");
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getDrivingLicenseCertificate({ ...DL_REQUEST, apiKey: "" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getDrivingLicenseCertificate({ ...DL_REQUEST, clientId: "" })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getDrivingLicenseCertificate({ ...DL_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getDrivingLicenseCertificate(DL_REQUEST)).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/transporthp/v3/",
    });

    await client.getVehicleRegistrationCertificate(RC_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/transporthp/v3/rvcer/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("driving license tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createDrivingLicenseTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(DL_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/drvlc/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual(DL_PARAMS);
  });

  test("vehicle registration tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([xmlResponse("<Certificate/>")]);
    const tool = createVehicleRegistrationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...RC_INPUT, format: "xml" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/xml");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rvcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual(RC_PARAMS);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(DrivingLicenseInput.safeParse({ ...DL_INPUT, txnId: "nope" }).success).toBe(false);
    expect(VehicleRegistrationInput.safeParse({ ...RC_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(DrivingLicenseInput.safeParse({ ...DL_INPUT, format: "json" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty credentials", () => {
    expect(DrivingLicenseInput.safeParse({ ...DL_INPUT, unexpected: true }).success).toBe(false);
    expect(DrivingLicenseInput.safeParse({ ...DL_INPUT, apiKey: "" }).success).toBe(false);
    expect(DrivingLicenseInput.safeParse({ ...DL_INPUT, dlno: "" }).success).toBe(false);
    expect(VehicleRegistrationInput.safeParse({ ...RC_INPUT, chasis_no: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createDrivingLicenseTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(DL_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
