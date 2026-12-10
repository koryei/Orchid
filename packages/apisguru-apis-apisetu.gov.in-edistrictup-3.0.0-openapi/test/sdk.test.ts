import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  EdistrictUpSdkClient,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CertificateInput,
  MCP_TOOLS,
  createBirthCertificateTool,
  createCasteCertificateTool,
  createDeathCertificateTool,
  createDisabledPersonCertificateTool,
  createDomicileCertificateTool,
  createIncomeCertificateTool,
  findTool,
  type EdistrictUpMcpTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const PDF_BYTES = "%PDF-1.4\n%%EOF\n";

const APPLICATION_NO = "1234";
const CERTIFICATE_ID = "2345";

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
  ApplicationNo: APPLICATION_NO,
  CertificateID: CERTIFICATE_ID,
};

const BASE_REQUEST = {
  ...BASE_INPUT,
  certificateParameters: {
    ApplicationNo: APPLICATION_NO,
    CertificateID: CERTIFICATE_ID,
  },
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
    expect(SDK_ENDPOINTS.length).toBe(6);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /btcer/certificate",
      "POST /ctcer/certificate",
      "POST /dmcer/certificate",
      "POST /dpicr/certificate",
      "POST /dtcer/certificate",
      "POST /incer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "btcer",
      "ctcer",
      "dmcer",
      "dpicr",
      "dtcer",
      "incer",
    ]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path.endsWith("/certificate")).toBe(true);
    }
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    expect(findTool("get_income_certificate")?.path).toBe("/incer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(6);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/edistrictup/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("EdistrictUpSdkClient", () => {
  test("posts the birth certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBirthCertificate(BASE_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.text).toBe("");

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/btcer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: BASE_INPUT.txnId,
      format: "pdf",
      certificateParameters: {
        ApplicationNo: APPLICATION_NO,
        CertificateID: CERTIFICATE_ID,
      },
    });
  });

  test("routes each certificate method to its own path", async () => {
    const mock = makeFetch([
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch });
    await client.getBirthCertificate(BASE_REQUEST);
    await client.getCasteCertificate(BASE_REQUEST);
    await client.getDomicileCertificate(BASE_REQUEST);
    await client.getDisabledPersonCertificate(BASE_REQUEST);
    await client.getDeathCertificate(BASE_REQUEST);
    await client.getIncomeCertificate(BASE_REQUEST);

    expect(mock.calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/edistrictup/v3/btcer/certificate",
      "/edistrictup/v3/ctcer/certificate",
      "/edistrictup/v3/dmcer/certificate",
      "/edistrictup/v3/dpicr/certificate",
      "/edistrictup/v3/dtcer/certificate",
      "/edistrictup/v3/incer/certificate",
    ]);
  });

  test("decodes an XML certificate response", async () => {
    const mock = makeFetch([xmlResponse("<Certificate><name>Birth</name></Certificate>")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBirthCertificate({ ...BASE_REQUEST, format: "xml" });

    expect(result.contentType).toBe("application/xml");
    expect(result.text).toBe("<Certificate><name>Birth</name></Certificate>");
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getCasteCertificate({
      ...BASE_REQUEST,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Caste certificate verification" },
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

    const error = await client.getDeathCertificate(BASE_REQUEST).catch((err: unknown) => err);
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

    const result = await client.getIncomeCertificate(BASE_REQUEST);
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

    await client.getDomicileCertificate(BASE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getBirthCertificate({ ...BASE_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getBirthCertificate({ ...BASE_REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getBirthCertificate({ ...BASE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getBirthCertificate(BASE_REQUEST)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new EdistrictUpSdkClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/edistrictup/v3/",
    });

    await client.getBirthCertificate(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/edistrictup/v3/btcer/certificate");
  });

  test("rejects an incomplete certificate parameter set", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getBirthCertificate({
        ...BASE_REQUEST,
        certificateParameters: { ApplicationNo: "", CertificateID: CERTIFICATE_ID },
      })
    ).rejects.toThrow("ApplicationNo is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  const factories: Array<{ factory: (options: object) => EdistrictUpMcpTool; path: string }> = [
    { factory: createBirthCertificateTool, path: "/btcer/certificate" },
    { factory: createCasteCertificateTool, path: "/ctcer/certificate" },
    { factory: createDomicileCertificateTool, path: "/dmcer/certificate" },
    { factory: createDisabledPersonCertificateTool, path: "/dpicr/certificate" },
    { factory: createDeathCertificateTool, path: "/dtcer/certificate" },
    { factory: createIncomeCertificateTool, path: "/incer/certificate" },
  ];

  test("birth certificate tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createBirthCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(BASE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/btcer/certificate`);
  });

  test("every MCP tool dispatches to its declared endpoint", async () => {
    expect(factories.length).toBe(MCP_TOOLS.length);
    expect(MCP_TOOLS.map((t) => t.path)).toEqual(factories.map((f) => f.path));
    for (const entry of factories) {
      const mock = makeFetch([pdfResponse()]);
      const tool = entry.factory({ fetch: mock.fetch });
      expect(tool.path).toBe(entry.path);
      expect(tool.method).toBe("POST");
      const result = await tool.handler(BASE_INPUT);
      expect(result.status).toBe(200);
      expect(mock.calls.length).toBe(1);
      expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}${entry.path}`);
    }
  });

  test("income certificate tool surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createIncomeCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, format: "json" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    expect(CertificateInput.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, ApplicationNo: "" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...BASE_INPUT, CertificateID: "" }).success).toBe(false);
  });
});
