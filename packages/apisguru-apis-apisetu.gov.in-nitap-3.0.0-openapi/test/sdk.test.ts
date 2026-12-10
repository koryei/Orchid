import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  ApiError,
  NitapSdkClient,
  SDK_ENDPOINTS,
  buildCertificateBody,
  createClient,
  isUuid,
  validateCertificateRequest,
  type CertificateRequest,
} from "../src/client.js";
import {
  DegreeCertificateInput,
  MCP_TOOLS,
  createDegreeCertificateTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const CONSENT_ID = "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba";

const PARAMS = {
  RROLL: "130001",
  REGNO: "8/300001",
  CNAME: "RAMESH KUMAR",
  YEAR: "2020",
};

const REQUEST: CertificateRequest = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf",
  certificateParameters: PARAMS,
};

const CONSENT = {
  consent: {
    consentId: CONSENT_ID,
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer-1" },
    dataProvider: { id: "provider-1" },
    purpose: { description: "Degree certificate verification" },
    user: { idType: "mobile", idNumber: "9999999999", mobile: "9999999999", email: "a@b.test" },
    data: { id: "data-1" },
    permission: {
      access: "read",
      dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-02-01T00:00:00.000Z" },
      frequency: { unit: "day", value: 1, repeats: 1 },
    },
  },
  signature: { signature: "signed-consent" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function pdfResponse(bytes: number[]): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { "Content-Type": "application/pdf" },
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
    return queue.shift() ?? jsonResponse({ error: "unexpected_call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /dgcer/certificate"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("dgcer");
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe("/dgcer/certificate");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_degree_certificate")?.operationId).toBe("dgcer");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/nitap/v3");
    expect(index.API_KEY_HEADER).toBe(API_KEY_HEADER);
    expect(index.CLIENT_ID_HEADER).toBe(CLIENT_ID_HEADER);
    expect(typeof index.createClient).toBe("function");
  });
});

describe("NitapSdkClient", () => {
  test("posts the certificate request with auth headers and JSON body", async () => {
    const mock = makeFetch([pdfResponse([0x25, 0x50, 0x44, 0x46])]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDegreeCertificate(REQUEST);

    expect(result.status).toBe(200);
    expect(result.contentType).toBe("application/pdf");
    expect(result.document).toBeInstanceOf(Uint8Array);
    expect(result.document?.length).toBe(4);
    expect(result.data).toBeNull();

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/dgcer/certificate`);
    expect(call?.headers.get("x-apisetu-apikey")).toBe("test-api-key");
    expect(call?.headers.get("x-apisetu-clientid")).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
  });

  test("sends the consent artifact when supplied", async () => {
    const mock = makeFetch([jsonResponse({ status: "ok" })]);
    const client = new NitapSdkClient({ fetch: mock.fetch });
    const result = await client.getDegreeCertificate({ ...REQUEST, consentArtifact: CONSENT });

    expect(result.data).toEqual({ status: "ok" });
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe(CONSENT_ID);
    expect(body.consentArtifact.signature.signature).toBe("signed-consent");
  });

  test("defaults the format to pdf when omitted", async () => {
    const mock = makeFetch([pdfResponse([1, 2, 3])]);
    const client = createClient({ fetch: mock.fetch });
    await client.getDegreeCertificate({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
    });
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ txnId: TXN_ID, format: "pdf" });
  });

  test("returns text payloads for xml responses", async () => {
    const mock = makeFetch([
      new Response("<Certificate/>", {
        status: 200,
        headers: { "Content-Type": "application/xml" },
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDegreeCertificate(REQUEST);
    expect(result.document).toBeNull();
    expect(result.data).toEqual({ raw: "<Certificate/>" });
  });

  test("parses the JSON error envelope without retrying 400", async () => {
    const mock = makeFetch([
      jsonResponse(
        { error: "invalid_txnid", errorDescription: "The txnId parameter must be in UUID format" },
        400
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const error = await client.getDegreeCertificate(REQUEST).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toEqual({
      error: "invalid_txnid",
      errorDescription: "The txnId parameter must be in UUID format",
    });
    expect(mock.calls.length).toBe(1);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 429, { "Retry-After": "0" }),
      pdfResponse([9, 9]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getDegreeCertificate(REQUEST);

    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      pdfResponse([7]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.getDegreeCertificate(REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("aborts a hanging request after the timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getDegreeCertificate(REQUEST)).rejects.toThrow();
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse([1])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDegreeCertificate({ ...REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getDegreeCertificate({ ...REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a malformed transaction id", async () => {
    const mock = makeFetch([pdfResponse([1])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDegreeCertificate({ ...REQUEST, txnId: "not-a-uuid" })).rejects.toThrow(
      "txnId must be a UUID"
    );
    await expect(client.getDegreeCertificate({ ...REQUEST, txnId: "" })).rejects.toThrow(
      "txnId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects incomplete certificate parameters", async () => {
    const mock = makeFetch([pdfResponse([1])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getDegreeCertificate({
        ...REQUEST,
        certificateParameters: { RROLL: "1", REGNO: "", CNAME: "A", YEAR: "2020" },
      })
    ).rejects.toThrow("certificateParameters.REGNO is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse([1])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getDegreeCertificate({ ...REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse([1])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getDegreeCertificate(REQUEST)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse([1])]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/nitap/v3/" });

    await client.getDegreeCertificate(REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/nitap/v3/dgcer/certificate");
  });

  test("handles an empty success body", async () => {
    const mock = makeFetch([new Response("", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDegreeCertificate(REQUEST);
    expect(result.status).toBe(200);
    expect(result.data).toBeNull();
    expect(result.document).toBeNull();
  });
});

describe("request helpers", () => {
  test("isUuid recognises canonical UUIDs only", () => {
    expect(isUuid(TXN_ID)).toBe(true);
    expect(isUuid(CONSENT_ID)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("f7f1469c-29b0-4325-9dfc")).toBe(false);
  });

  test("validateCertificateRequest defaults the format", () => {
    const validated = validateCertificateRequest({ apiKey: "k", clientId: "c", txnId: TXN_ID });
    expect(validated.format).toBe("pdf");
  });

  test("buildCertificateBody serializes only provided sections", () => {
    expect(buildCertificateBody({ apiKey: "k", clientId: "c", txnId: TXN_ID })).toEqual({
      txnId: TXN_ID,
      format: "pdf",
    });
    expect(buildCertificateBody({ ...REQUEST, consentArtifact: CONSENT }).consentArtifact).toEqual(
      CONSENT
    );
  });

  test("validateCertificateRequest rejects unsupported formats and bad consent ids", () => {
    expect(() =>
      validateCertificateRequest({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "xml" as "pdf",
      })
    ).toThrow("Unsupported format");
    expect(() =>
      validateCertificateRequest({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        consentArtifact: { ...CONSENT, consent: { ...CONSENT.consent, consentId: "nope" } },
      })
    ).toThrow("consentArtifact.consent.consentId must be a UUID");
  });
});

describe("MCP tool handlers", () => {
  test("tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse([0x25, 0x50])]);
    const tool = createDegreeCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(REQUEST);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.document?.length).toBe(2);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/dgcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters.CNAME).toBe("RAMESH KUMAR");
  });

  test("schema rejects non-UUID transaction ids and unknown properties", () => {
    expect(DegreeCertificateInput.safeParse({ ...REQUEST, txnId: "abc" }).success).toBe(false);
    expect(DegreeCertificateInput.safeParse({ ...REQUEST, unexpected: true }).success).toBe(false);
    expect(DegreeCertificateInput.safeParse({ ...REQUEST, apiKey: "" }).success).toBe(false);
    expect(DegreeCertificateInput.safeParse({ ...REQUEST, format: "xml" }).success).toBe(false);
  });

  test("schema applies the pdf default and accepts a consent artifact", () => {
    const parsed = DegreeCertificateInput.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      consentArtifact: CONSENT,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.format).toBe("pdf");
    expect(parsed.data.consentArtifact?.consent.consentId).toBe(CONSENT_ID);
  });

  test("schema rejects an incomplete certificate parameter set", () => {
    expect(
      DegreeCertificateInput.safeParse({
        ...REQUEST,
        certificateParameters: { RROLL: "1", REGNO: "2", CNAME: "A" },
      }).success
    ).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createDegreeCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });
    await expect(
      tool.handler({
        ...REQUEST,
        format: "pdf",
      })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
