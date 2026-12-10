import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  ApiError,
  AharakarClient,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  DownloadRationCardCertificateInput,
  MCP_TOOLS,
  createDownloadRationCardCertificateTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const PDF_BODY = "%PDF-1.4 ration card certificate";

const VALID_PARAMS = {
  rationCardNo: "BGxxxxx1257xx",
  UID: "123412341234",
  FullName: "Sunil Kumar",
};

function pdfResponse(body: string = PDF_BODY, status = 200): Response {
  return new Response(new TextEncoder().encode(body), {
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
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /ratcr/certificate", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/ratcr/certificate");
    expect(endpoint?.operationId).toBe("ratcr");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/ratcr/certificate");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("download_ration_card_certificate")?.path).toBe("/ratcr/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/aharakar/v3");
  });
});

describe("AharakarClient", () => {
  test("posts the certificate request with apisetu headers and returns the PDF bytes", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key-1", clientId: "client-1" });
    const result = await client.downloadRationCardCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: VALID_PARAMS,
    });

    expect(result.status).toBe(200);
    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BODY);

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/ratcr/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("key-1");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: VALID_PARAMS,
    });
  });

  test("omits optional fields that were not supplied", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new AharakarClient({ fetch: mock.fetch });
    await client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ txnId: TXN_ID, format: "pdf" });
  });

  test("forwards a consent artifact in the request body", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.downloadRationCardCertificate({
      txnId: TXN_ID,
      format: "pdf",
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Ration card verification" },
          user: { idType: "AADHAAR", idNumber: "123412341234", mobile: "9999999999", email: "a@b.c" },
          data: { id: "data-id" },
          permission: {
            access: "read",
            dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-02-01T00:00:00.000Z" },
            frequency: { unit: "day", value: 1, repeats: 1 },
          },
        },
        signature: { signature: "signed" },
      },
    });

    const sent = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(sent.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(sent.consentArtifact.signature.signature).toBe("signed");
  });

  test("decodes a text certificate body through the text helper", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const text = await client.downloadRationCardCertificateText({ txnId: TXN_ID, format: "pdf" });

    expect(text).toBe(PDF_BODY);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_authentication" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" });

    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" });

    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "missing_parameter", errorDescription: "Please provide all mandatory parameters" }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 401 unauthorized response", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid_authentication" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError after exhausting retries on persistent 504", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const error = await client
      .downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(504);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects an empty transaction id before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.downloadRationCardCertificate({ txnId: "", format: "pdf" })).rejects.toThrow(
      "txnId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported certificate format", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const badFormat = "xml" as "pdf";

    await expect(
      client.downloadRationCardCertificate({ txnId: TXN_ID, format: badFormat })
    ).rejects.toThrow("Unsupported format");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, apiKey: "abc\r\nX-Injected: 1", baseDelayMs: 1 });

    await expect(
      client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("joins the configured base path with the operation path", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/aharakar/v3/" });

    await expect(
      client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" })
    ).resolves.toBeDefined();
    expect(mock.calls[0]?.url).toBe("https://example.test/aharakar/v3/ratcr/certificate");
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(
      client.downloadRationCardCertificate({ txnId: TXN_ID, format: "pdf" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("download_ration_card_certificate handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createDownloadRationCardCertificateTool({ fetch: mock.fetch, apiKey: "key-1" });
    const parsed = tool.inputSchema.safeParse({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: VALID_PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      return;
    }

    const result = await tool.handler(parsed.data);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BODY);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get(API_KEY_HEADER)).toBe("key-1");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual(VALID_PARAMS);
  });

  test("input schema rejects a non-UUID transaction id", () => {
    expect(DownloadRationCardCertificateInput.safeParse({ txnId: "abc", format: "pdf" }).success).toBe(
      false
    );
  });

  test("input schema rejects an unsupported format", () => {
    expect(
      DownloadRationCardCertificateInput.safeParse({ txnId: TXN_ID, format: "json" }).success
    ).toBe(false);
  });

  test("input schema rejects unknown properties", () => {
    expect(
      DownloadRationCardCertificateInput.safeParse({ txnId: TXN_ID, format: "pdf", unexpected: true })
        .success
    ).toBe(false);
  });

  test("input schema rejects certificate parameters missing required fields", () => {
    expect(
      DownloadRationCardCertificateInput.safeParse({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { rationCardNo: "BGxxxxx1257xx" },
      }).success
    ).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createDownloadRationCardCertificateTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler({ txnId: TXN_ID, format: "pdf" })).rejects.toBeInstanceOf(ApiError);
  });
});
