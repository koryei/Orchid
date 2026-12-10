import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  EdistrictandamanSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CertificateInput,
  MCP_TOOLS,
  OPERATION_DEFINITIONS,
  createCertificateTool,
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

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
  CertificateNumber: "20190101IN00098",
};

const BASE_REQUEST = {
  apiKey: BASE_INPUT.apiKey,
  clientId: BASE_INPUT.clientId,
  txnId: BASE_INPUT.txnId,
  format: BASE_INPUT.format,
  certificateParameters: { CertificateNumber: BASE_INPUT.CertificateNumber },
};

const SPEC_OPERATIONS = [
  ["POST", "/brlcs/certificate", "brlcs"],
  ["POST", "/dpcer/certificate", "dpcer"],
  ["POST", "/fmcer/certificate", "fmcer"],
  ["POST", "/incer/certificate", "incer"],
  ["POST", "/lccep/certificate", "lccep"],
  ["POST", "/ndcer/certificate", "ndcer"],
  ["POST", "/obcer/certificate", "obcer"],
  ["POST", "/rmcer/certificate", "rmcer"],
  ["POST", "/rscer/certificate", "rscer"],
  ["POST", "/rucer/certificate", "rucer"],
  ["POST", "/sicrd/certificate", "sicrd"],
  ["POST", "/vlcer/certificate", "vlcer"],
] as const;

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
    expect(SDK_ENDPOINTS.length).toBe(SPEC_OPERATIONS.length);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(
      SPEC_OPERATIONS.map(([method, path]) => `${method} ${path}`)
    );
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(
      SPEC_OPERATIONS.map(([, , operationId]) => operationId)
    );
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_OPERATIONS.length);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(
      SPEC_OPERATIONS.map(([method, path]) => `${method} ${path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_income_certificate")?.path).toBe("/incer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(SPEC_OPERATIONS.length);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/edistrictandaman/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("EdistrictandamanSdkClient", () => {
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
      certificateParameters: { CertificateNumber: "20190101IN00098" },
    });
  });

  test("every operation dispatches to its documented path", async () => {
    const mock = makeFetch(SPEC_OPERATIONS.map(() => pdfResponse()));
    const client = createClient({ fetch: mock.fetch });
    for (const [method, path, operationId] of SPEC_OPERATIONS) {
      await client.fetchCertificate(operationId, BASE_REQUEST);
      const call = mock.calls[mock.calls.length - 1];
      expect(call?.method).toBe(method);
      expect(call?.url).toBe(`${DEFAULT_BASE_URL}${path}`);
    }
    expect(mock.calls.length).toBe(SPEC_OPERATIONS.length);
  });

  test("named helper methods map to their operations", async () => {
    const mock = makeFetch(SPEC_OPERATIONS.map(() => pdfResponse()));
    const client = createClient({ fetch: mock.fetch });
    await client.getBarLicenseCertificate(BASE_REQUEST);
    await client.getDependencyCertificate(BASE_REQUEST);
    await client.getFamilyMembershipCertificate(BASE_REQUEST);
    await client.getLocalCandidateCertificate(BASE_REQUEST);
    await client.getNoDuesCertificate(BASE_REQUEST);
    await client.getObcCertificate(BASE_REQUEST);
    await client.getMarriageCertificate(BASE_REQUEST);
    await client.getResidenceCertificate(BASE_REQUEST);
    await client.getRegionalLanguageCertificate(BASE_REQUEST);
    await client.getSeniorCitizenCertificate(BASE_REQUEST);
    await client.getValuationCertificate(BASE_REQUEST);
    expect(mock.calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/edistrictandaman/v3/brlcs/certificate",
      "/edistrictandaman/v3/dpcer/certificate",
      "/edistrictandaman/v3/fmcer/certificate",
      "/edistrictandaman/v3/lccep/certificate",
      "/edistrictandaman/v3/ndcer/certificate",
      "/edistrictandaman/v3/obcer/certificate",
      "/edistrictandaman/v3/rmcer/certificate",
      "/edistrictandaman/v3/rscer/certificate",
      "/edistrictandaman/v3/rucer/certificate",
      "/edistrictandaman/v3/sicrd/certificate",
      "/edistrictandaman/v3/vlcer/certificate",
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
          user: { idType: "MOBILE", idNumber: "9999999999", mobile: "9999999999", email: "a@b.c" },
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
    const client = new EdistrictandamanSdkClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.getValuationCertificate(BASE_REQUEST);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getIncomeCertificate({ ...BASE_REQUEST, apiKey: "" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.getIncomeCertificate({ ...BASE_REQUEST, clientId: "" })
    ).rejects.toThrow("clientId is required");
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
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/edistrictandaman/v3/",
    });

    await client.getIncomeCertificate(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/edistrictandaman/v3/incer/certificate");
  });

  test("times out via AbortController", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.getIncomeCertificate(BASE_REQUEST)).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("income certificate tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const definition = OPERATION_DEFINITIONS.find((d) => d.operationId === "incer");
    expect(definition).toBeDefined();
    if (!definition) return;
    const tool = createCertificateTool(definition, { fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(BASE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.certificateParameters).toEqual({ CertificateNumber: "20190101IN00098" });
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty values", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, CertificateNumber: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const definition = OPERATION_DEFINITIONS.find((d) => d.operationId === "brlcs");
    expect(definition).toBeDefined();
    if (!definition) return;
    const tool = createCertificateTool(definition, { fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
