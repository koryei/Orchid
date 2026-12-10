import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  FutureGeneraliSdkClient,
  SDK_ENDPOINTS,
  createClient,
  describeCertificateKind,
} from "../src/client.js";
import { CertificateQueryInput, MCP_TOOLS, createCertificateTool, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const PDF_BYTES = "%PDF-1.4\n%%EOF\n";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const POLICY_NO = "V1234567";
const FULL_NAME = "Sunil Kumar";

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  policyno: POLICY_NO,
  FullName: FULL_NAME,
};

const BASE_REQUEST = {
  ...BASE_INPUT,
  certificateParameters: { policyno: POLICY_NO, FullName: FULL_NAME },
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

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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
      "POST /cripc/certificate",
      "POST /cvipc/certificate",
      "POST /hmipc/certificate",
      "POST /tripc/certificate",
      "POST /twipc/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "cripc",
      "cvipc",
      "hmipc",
      "tripc",
      "twipc",
    ]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_car_insurance_certificate")?.path).toBe("/cripc/certificate");
    expect(findTool("get_commercial_vehicle_insurance_certificate")?.path).toBe(
      "/cvipc/certificate"
    );
    expect(findTool("get_home_insurance_certificate")?.path).toBe("/hmipc/certificate");
    expect(findTool("get_travel_insurance_certificate")?.path).toBe("/tripc/certificate");
    expect(findTool("get_two_wheeler_insurance_certificate")?.path).toBe("/twipc/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(5);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/futuregenerali/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });

  test("describes each certificate kind from the OpenAPI summaries", () => {
    expect(describeCertificateKind("car")).toBe("Insurance Policy - Car");
    expect(describeCertificateKind("home")).toBe("Insurance Policy - Home");
    expect(describeCertificateKind("travel")).toBe("Insurance Policy - Travel");
  });
});

describe("FutureGeneraliSdkClient", () => {
  test("posts the car certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCarInsuranceCertificate(BASE_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/cripc/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { policyno: POLICY_NO, FullName: FULL_NAME },
    });
  });

  test("every product operation hits its own path", async () => {
    const mock = makeFetch([
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
    ]);
    const client = new FutureGeneraliSdkClient({ fetch: mock.fetch });

    await client.getCarInsuranceCertificate(BASE_REQUEST);
    await client.getCommercialVehicleInsuranceCertificate(BASE_REQUEST);
    await client.getHomeInsuranceCertificate(BASE_REQUEST);
    await client.getTravelInsuranceCertificate(BASE_REQUEST);
    await client.getTwoWheelerInsuranceCertificate(BASE_REQUEST);

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/cripc/certificate`,
      `${DEFAULT_BASE_URL}/cvipc/certificate`,
      `${DEFAULT_BASE_URL}/hmipc/certificate`,
      `${DEFAULT_BASE_URL}/tripc/certificate`,
      `${DEFAULT_BASE_URL}/twipc/certificate`,
    ]);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getHomeInsuranceCertificate({
      ...BASE_REQUEST,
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
      .getCarInsuranceCertificate(BASE_REQUEST)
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

    const result = await client.getTravelInsuranceCertificate(BASE_REQUEST);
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

    await client.getCommercialVehicleInsuranceCertificate(BASE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getCarInsuranceCertificate({ ...BASE_REQUEST, apiKey: "" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getCarInsuranceCertificate({ ...BASE_REQUEST, clientId: "" })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getCarInsuranceCertificate({ ...BASE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getCarInsuranceCertificate(BASE_REQUEST)).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/futuregenerali/v3/" });

    await client.getTwoWheelerInsuranceCertificate(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/futuregenerali/v3/twipc/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("car tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createCertificateTool(
      {
        kind: "car",
        name: "get_car_insurance_certificate",
        path: "/cripc/certificate",
        operationId: "cripc",
        description: "Car certificate",
      },
      { fetch: mock.fetch }
    );
    const parsed = tool.inputSchema.safeParse(BASE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/cripc/certificate`);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(CertificateQueryInput.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(CertificateQueryInput.safeParse({ ...BASE_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty credentials", () => {
    expect(CertificateQueryInput.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(false);
    expect(CertificateQueryInput.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(CertificateQueryInput.safeParse({ ...BASE_INPUT, policyno: "" }).success).toBe(false);
    expect(CertificateQueryInput.safeParse({ ...BASE_INPUT, FullName: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createCertificateTool(
      {
        kind: "travel",
        name: "get_travel_insurance_certificate",
        path: "/tripc/certificate",
        operationId: "tripc",
        description: "Travel certificate",
      },
      { fetch: mock.fetch, baseDelayMs: 1 }
    );

    await expect(tool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
