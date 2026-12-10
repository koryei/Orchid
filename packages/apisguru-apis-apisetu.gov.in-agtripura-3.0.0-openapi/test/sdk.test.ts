import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  AgtripuraClient,
  ApiError,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createAgtripuraClient,
} from "../src/client.js";
import {
  CertificateRequestSchema,
  MCP_TOOLS,
  createPensionCertificateTool,
  createProvidentFundTool,
  findTool,
  toBase64,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);

function pdfResponse(status = 200): Response {
  return new Response(PDF_BYTES, {
    status,
    headers: { "Content-Type": "application/pdf" },
  });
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
      body: typeof init?.body === "string" ? init.body : "",
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual(["POST /pecer/certificate", "POST /prfnd/certificate"]);
    expect(SDK_ENDPOINTS.every((e) => typeof e.operationId === "string" && e.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS mirrors the same endpoints with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("pecer_certificate")?.path).toBe("/pecer/certificate");
    expect(findTool("prfnd_certificate")?.path).toBe("/prfnd/certificate");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("AgtripuraClient", () => {
  test("posts the pension certificate request body to the default base URL", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createAgtripuraClient({ fetch: mock.fetch, apiKey: "k-1", clientId: "c-1" });

    const result = await client.fetchPensionCertificate({
      txnId: TXN_ID,
      certificateParameters: { AC_NO: "123456789", DOB: "31-12-1980" },
    });

    expect(result.status).toBe(200);
    expect(result.contentType).toBe("application/pdf");
    expect(result.bytes.length).toBe(PDF_BYTES.length);

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apisetu.gov.in");
    expect(url.pathname).toBe("/agtripura/v3/pecer/certificate");
    expect(call?.headers.get(API_KEY_HEADER)).toBe("k-1");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("c-1");
    expect(call?.headers.get("Content-Type")).toBe("application/json");

    const body = JSON.parse(call?.body ?? "{}") as Record<string, unknown>;
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
    expect(body.certificateParameters).toEqual({ AC_NO: "123456789", DOB: "31-12-1980" });
  });

  test("posts the provident fund request to /prfnd/certificate on a custom base URL", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new AgtripuraClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });

    await client.fetchProvidentFundCertificate({ txnId: TXN_ID, format: "pdf" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/prfnd/certificate");
    const body = JSON.parse(mock.calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(body.format).toBe("pdf");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createAgtripuraClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.fetchPensionCertificate({ txnId: TXN_ID });
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502/503 before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad_gatewy" }, 502),
      jsonResponse({ error: "service_unavailable" }, 503),
      pdfResponse(),
    ]);
    const client = createAgtripuraClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.fetchProvidentFundCertificate({ txnId: TXN_ID });
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed error body on a 400", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "missing_parameter", errorDescription: "Please provide all mandatory parameters" }, 400),
    ]);
    const client = createAgtripuraClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.fetchPensionCertificate({ txnId: TXN_ID }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toEqual({
      error: "missing_parameter",
      errorDescription: "Please provide all mandatory parameters",
    });
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 504 after exhausting retries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
    ]);
    const client = createAgtripuraClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.fetchPensionCertificate({ txnId: TXN_ID })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("keeps the status code when an error body is not JSON", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 404, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createAgtripuraClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.fetchProvidentFundCertificate({ txnId: TXN_ID }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toBe("{not json");
  });

  test("rejects a missing txnId before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createAgtripuraClient({ fetch: mock.fetch });

    await expect(client.fetchPensionCertificate({ txnId: "" })).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects incomplete certificate parameters", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createAgtripuraClient({ fetch: mock.fetch });

    await expect(
      client.fetchPensionCertificate({ txnId: TXN_ID, certificateParameters: { AC_NO: "1", DOB: "" } })
    ).rejects.toThrow("certificateParameters requires AC_NO and DOB");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks unsafe base URL protocols", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createAgtripuraClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.fetchPensionCertificate({ txnId: TXN_ID })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createAgtripuraClient({
      fetch: mock.fetch,
      headers: { "X-Test": "value\r\nX-Injected: 1" },
    });

    await expect(client.fetchPensionCertificate({ txnId: TXN_ID })).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });

  test("exposes the documented default base URL", () => {
    expect(DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/agtripura/v3");
  });
});

describe("MCP tool handlers", () => {
  test("pecer_certificate handler validates input and returns a base64 document", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createPensionCertificateTool({ fetch: mock.fetch });

    const parsed = tool.inputSchema.safeParse({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { AC_NO: "123456789", DOB: "31-12-1980" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(result.byteLength).toBe(PDF_BYTES.length);
    expect(result.base64).toBe(toBase64(PDF_BYTES));
    expect(mock.calls.length).toBe(1);
  });

  test("prfnd_certificate handler routes to the provident fund endpoint", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createProvidentFundTool({ fetch: mock.fetch });

    const result = await tool.handler({ txnId: TXN_ID });
    expect(result.contentType).toBe("application/pdf");
    expect(result.byteLength).toBe(PDF_BYTES.length);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/agtripura/v3/prfnd/certificate");
  });

  test("handler rejects input the strict schema does not allow", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createPensionCertificateTool({ fetch: mock.fetch });

    await expect(tool.handler({ txnId: "nope" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("schema rejects a non-UUID txnId", () => {
    expect(CertificateRequestSchema.safeParse({ txnId: "not-a-uuid" }).success).toBe(false);
  });

  test("schema rejects unknown properties and unsupported formats", () => {
    expect(CertificateRequestSchema.safeParse({ txnId: TXN_ID, extra: true }).success).toBe(false);
    expect(CertificateRequestSchema.safeParse({ txnId: TXN_ID, format: "xml" }).success).toBe(false);
  });

  test("schema accepts a full consent artifact", () => {
    const parsed = CertificateRequestSchema.safeParse({
      txnId: TXN_ID,
      format: "pdf",
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T10:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Certificate verification" },
          user: { idType: "mobile", idNumber: "9999999999", mobile: "9999999999", email: "user@example.test" },
          data: { id: "data-id" },
          permission: {
            access: "read",
            dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-12-31T00:00:00.000Z" },
            frequency: { unit: "DAY", value: 1, repeats: 1 },
          },
        },
        signature: { signature: "sig" },
      },
    });
    expect(parsed.success).toBe(true);
  });

  test("toBase64 encodes padding correctly", () => {
    expect(toBase64(new Uint8Array([]))).toBe("");
    expect(toBase64(new Uint8Array([0x66]))).toBe("Zg==");
    expect(toBase64(new Uint8Array([0x66, 0x6f]))).toBe("Zm8=");
    expect(toBase64(new Uint8Array([0x66, 0x6f, 0x6f]))).toBe("Zm9v");
  });
});
