import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  MunicipalAdminSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CertificateRequestInput,
  MCP_TOOLS,
  createKecerTool,
  createTapcnTool,
  createTdlcsTool,
  createUgdcnTool,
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
const DOCUMENT_NUMBER = "123113";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  DocumentNumber: DOCUMENT_NUMBER,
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
    expect(SDK_ENDPOINTS.length).toBe(4);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /kecer/certificate",
      "POST /tapcn/certificate",
      "POST /tdlcs/certificate",
      "POST /ugdcn/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["kecer", "tapcn", "tdlcs", "ugdcn"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path.startsWith("/")).toBe(true);
    }
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    expect(findTool("get_khatha_extract_certificate")?.path).toBe("/kecer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(4);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/municipaladmin/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("MunicipalAdminSdkClient", () => {
  test("posts the khatha extract request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.kecer({
      ...BASE_INPUT,
      certificateParameters: { DocumentNumber: DOCUMENT_NUMBER },
    });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/kecer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: DOCUMENT_NUMBER },
    });
  });

  test("routes every operation to its documented path", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse(), pdfResponse(), pdfResponse()]);
    const client = new MunicipalAdminSdkClient({ fetch: mock.fetch });
    const request = { ...BASE_INPUT, certificateParameters: { DocumentNumber: DOCUMENT_NUMBER } };

    await client.kecer(request);
    await client.tapcn(request);
    await client.tdlcs(request);
    await client.ugdcn(request);

    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/kecer/certificate`,
      `${DEFAULT_BASE_URL}/tapcn/certificate`,
      `${DEFAULT_BASE_URL}/tdlcs/certificate`,
      `${DEFAULT_BASE_URL}/ugdcn/certificate`,
    ]);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.tdlcs({
      ...BASE_INPUT,
      certificateParameters: { DocumentNumber: "SRP-JN-1-2015-16-NT" },
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Trade license verification" },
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
    expect(body.certificateParameters.DocumentNumber).toBe("SRP-JN-1-2015-16-NT");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("parses the JSON error envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const request = { ...BASE_INPUT, certificateParameters: { DocumentNumber: DOCUMENT_NUMBER } };

    const error = await client.ugdcn(request).catch((err: unknown) => err);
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

    const result = await client.tapcn({
      ...BASE_INPUT,
      certificateParameters: { DocumentNumber: DOCUMENT_NUMBER },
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
    const client = new MunicipalAdminSdkClient({
      fetch: mock.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });

    await client.kecer({ ...BASE_INPUT, certificateParameters: { DocumentNumber: DOCUMENT_NUMBER } });
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials and parameters before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const request = { ...BASE_INPUT, certificateParameters: { DocumentNumber: DOCUMENT_NUMBER } };

    await expect(client.kecer({ ...request, apiKey: "" })).rejects.toThrow("apiKey is required");
    await expect(client.kecer({ ...request, clientId: "" })).rejects.toThrow("clientId is required");
    await expect(client.kecer({ ...request, txnId: "" })).rejects.toThrow("txnId is required");
    await expect(
      client.kecer({ ...request, certificateParameters: { DocumentNumber: "" } })
    ).rejects.toThrow("DocumentNumber is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.kecer({
        ...BASE_INPUT,
        apiKey: "k\r\nX-Injected: 1",
        certificateParameters: { DocumentNumber: DOCUMENT_NUMBER },
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url and normalises a trailing slash", async () => {
    const bad = makeFetch([pdfResponse()]);
    const badClient = createClient({ fetch: bad.fetch, baseUrl: "file:///etc/passwd" });
    await expect(
      badClient.kecer({ ...BASE_INPUT, certificateParameters: { DocumentNumber: DOCUMENT_NUMBER } })
    ).rejects.toThrow("Unsupported protocol");
    expect(bad.calls.length).toBe(0);

    const good = makeFetch([pdfResponse()]);
    const goodClient = createClient({
      fetch: good.fetch,
      baseUrl: "https://example.test/municipaladmin/v3/",
    });
    await goodClient.kecer({
      ...BASE_INPUT,
      certificateParameters: { DocumentNumber: DOCUMENT_NUMBER },
    });
    expect(good.calls[0]?.url).toBe("https://example.test/municipaladmin/v3/kecer/certificate");
  });
});

describe("MCP tool handlers", () => {
  const factories = [
    { tool: createKecerTool, path: "/kecer/certificate" },
    { tool: createTapcnTool, path: "/tapcn/certificate" },
    { tool: createTdlcsTool, path: "/tdlcs/certificate" },
    { tool: createUgdcnTool, path: "/ugdcn/certificate" },
  ] as const;

  for (const { tool: factory, path } of factories) {
    test(`${factory().name} validates input and calls the SDK client`, async () => {
      const mock = makeFetch([pdfResponse()]);
      const tool = factory({ fetch: mock.fetch });
      const parsed = tool.inputSchema.safeParse(BASE_INPUT);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;

      const result = await tool.handler(parsed.data);
      expect(result.status).toBe(200);
      expect(mock.calls.length).toBe(1);
      expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}${path}`);
      expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual({
        DocumentNumber: DOCUMENT_NUMBER,
      });
    });
  }

  test("schema rejects a non-UUID transaction id", () => {
    expect(CertificateRequestInput.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(CertificateRequestInput.safeParse({ ...BASE_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty values", () => {
    expect(CertificateRequestInput.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(false);
    expect(CertificateRequestInput.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(CertificateRequestInput.safeParse({ ...BASE_INPUT, DocumentNumber: "" }).success).toBe(
      false
    );
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createTdlcsTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
