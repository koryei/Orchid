import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  PhedHaryanaSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  EnlistmentCertificateInput,
  IdCardInput,
  MCP_TOOLS,
  SanctionCertificateInput,
  createEnlistmentCertificateTool,
  createIdCardTool,
  createSanctionCertificateTool,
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

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
};

const ENLISTMENT_INPUT = { ...BASE_INPUT, _unique_code: "7L017C" };
const ID_CARD_INPUT = { ...BASE_INPUT, _uniqueid: "JANNAR" };
const SANCTION_INPUT = { ...BASE_INPUT, _name: "Arjun Dev", consumer_id: "441947" };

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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /etcer/certificate",
      "POST /govid/certificate",
      "POST /sicer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["etcer", "govid", "sicer"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_id_card")?.path).toBe("/govid/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(3);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/phedharyana/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("PhedHaryanaSdkClient", () => {
  test("posts the enlistment certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEnlistmentCertificate({
      ...BASE_INPUT,
      certificateParameters: { _unique_code: "7L017C" },
    });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/etcer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { _unique_code: "7L017C" },
    });
  });

  test("posts the ID card request to its own path", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getIdCard({ ...BASE_INPUT, certificateParameters: { _uniqueid: "JANNAR" } });

    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/govid/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual({
      _uniqueid: "JANNAR",
    });
  });

  test("posts the sanction certificate request and forwards the consent artifact", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getSanctionCertificate({
      ...BASE_INPUT,
      certificateParameters: { _name: "Arjun Dev", consumer_id: "441947" },
      consentArtifact: {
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
      },
    });

    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/sicer/certificate`);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.certificateParameters).toEqual({ _name: "Arjun Dev", consumer_id: "441947" });
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("parses the JSON error envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .getEnlistmentCertificate({ ...BASE_INPUT, certificateParameters: { _unique_code: "7L017C" } })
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

    const result = await client.getIdCard({
      ...BASE_INPUT,
      certificateParameters: { _uniqueid: "JANNAR" },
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
    const client = new PhedHaryanaSdkClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await client.getSanctionCertificate({
      ...BASE_INPUT,
      certificateParameters: { _name: "Arjun Dev", consumer_id: "441947" },
    });
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const params = { ...BASE_INPUT, certificateParameters: { _uniqueid: "JANNAR" } };

    await expect(client.getIdCard({ ...params, apiKey: "" })).rejects.toThrow("apiKey is required");
    await expect(client.getIdCard({ ...params, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getIdCard({
        ...BASE_INPUT,
        apiKey: "k\r\nX-Injected: 1",
        certificateParameters: { _uniqueid: "JANNAR" },
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getIdCard({ ...BASE_INPUT, certificateParameters: { _uniqueid: "JANNAR" } })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/phedharyana/v3/",
    });

    await client.getIdCard({ ...BASE_INPUT, certificateParameters: { _uniqueid: "JANNAR" } });
    expect(mock.calls[0]?.url).toBe("https://example.test/phedharyana/v3/govid/certificate");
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

    await expect(
      client.getIdCard({ ...BASE_INPUT, certificateParameters: { _uniqueid: "JANNAR" } })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("enlistment tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createEnlistmentCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(ENLISTMENT_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/etcer/certificate`);
  });

  test("id card tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createIdCardTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(ID_CARD_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/govid/certificate`);
  });

  test("sanction tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createSanctionCertificateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(SANCTION_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual({
      _name: "Arjun Dev",
      consumer_id: "441947",
    });
  });

  test("schemas reject a non-UUID transaction id", () => {
    expect(EnlistmentCertificateInput.safeParse({ ...ENLISTMENT_INPUT, txnId: "nope" }).success).toBe(
      false
    );
    expect(IdCardInput.safeParse({ ...ID_CARD_INPUT, txnId: "nope" }).success).toBe(false);
    expect(SanctionCertificateInput.safeParse({ ...SANCTION_INPUT, txnId: "nope" }).success).toBe(
      false
    );
  });

  test("schemas reject an unsupported format", () => {
    expect(EnlistmentCertificateInput.safeParse({ ...ENLISTMENT_INPUT, format: "xml" }).success).toBe(
      false
    );
    expect(IdCardInput.safeParse({ ...ID_CARD_INPUT, format: "json" }).success).toBe(false);
  });

  test("schemas reject unknown properties and empty fields", () => {
    expect(IdCardInput.safeParse({ ...ID_CARD_INPUT, unexpected: true }).success).toBe(false);
    expect(IdCardInput.safeParse({ ...ID_CARD_INPUT, apiKey: "" }).success).toBe(false);
    expect(IdCardInput.safeParse({ ...ID_CARD_INPUT, _uniqueid: "" }).success).toBe(false);
    expect(SanctionCertificateInput.safeParse({ ...SANCTION_INPUT, consumer_id: "" }).success).toBe(
      false
    );
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createIdCardTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(ID_CARD_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
