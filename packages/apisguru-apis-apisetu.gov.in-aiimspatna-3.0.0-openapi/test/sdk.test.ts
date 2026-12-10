import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  ApiError,
  AiimsPatnaClient,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildCertificateRequest,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createLabrpTool, findTool, labrpInput } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const PARAMS = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  certificateParameters: {
    MobileNoRQ: "9999999999",
    FullName: "Sunil Kumar",
    DOB: "31-12-1980",
    GENDER: "M",
  },
};

const SAMPLE_CONSENT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer-1" },
    dataProvider: { id: "provider-1" },
    purpose: { description: "Certificate verification" },
    user: { idType: "mobile", idNumber: "9999999999", mobile: "9999999999", email: "user@example.com" },
    data: { id: "data-1" },
    permission: {
      access: "read",
      dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-02-01T00:00:00.000Z" },
      frequency: { unit: "day", value: 1, repeats: 1 },
    },
  },
  signature: { signature: "signed" },
};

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
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /labrp/certificate", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/labrp/certificate");
    expect(endpoint?.operationId).toBe("labrp");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/labrp/certificate");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("labrp_certificate")?.operationId).toBe("labrp");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/aiimspatna/v3");
  });
});

describe("AiimsPatnaClient", () => {
  test("posts the certificate request with apisetu headers", async () => {
    const mock = makeFetch([jsonResponse({ Certificate: { name: "Clinical Laboratory Report" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getClinicalLaboratoryReport(PARAMS);

    expect(typeof result).toBe("string");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/labrp/certificate`);
    expect(call?.headers.get(API_KEY_HEADER.toLowerCase())).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER.toLowerCase())).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
    expect(body.certificateParameters).toEqual(PARAMS.certificateParameters);
    expect(body.consentArtifact).toBeUndefined();
  });

  test("returns a PDF payload as an ArrayBuffer", async () => {
    const pdf = new Response(new Uint8Array([37, 80, 68, 70]), {
      status: 200,
      headers: { "Content-Type": "application/pdf" },
    });
    const mock = makeFetch([pdf]);
    const client = new AiimsPatnaClient({ fetch: mock.fetch });
    const result = await client.getClinicalLaboratoryReport(PARAMS);

    expect(result instanceof ArrayBuffer).toBe(true);
    expect(new Uint8Array(result as ArrayBuffer)[0]).toBe(37);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });
    await client.getClinicalLaboratoryReport({ ...PARAMS, consentArtifact: SAMPLE_CONSENT });

    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ ok: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getClinicalLaboratoryReport(PARAMS);

    expect(result).toBe('{"ok":true}');
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad_gateway" }, 502),
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ ok: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.getClinicalLaboratoryReport(PARAMS);

    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getClinicalLaboratoryReport(PARAMS).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: "record_not_found", errorDescription: "No record found" });
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 401 unauthorized response", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid_authentication" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getClinicalLaboratoryReport(PARAMS)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("times out a hanging request via AbortController", async () => {
    const hanging: typeof globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getClinicalLaboratoryReport(PARAMS)).rejects.toThrow("aborted");
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getClinicalLaboratoryReport({ ...PARAMS, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getClinicalLaboratoryReport({ ...PARAMS, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-UUID txnId", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getClinicalLaboratoryReport({ ...PARAMS, txnId: "not-a-uuid" })).rejects.toThrow(
      "txnId must be in UUID format"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getClinicalLaboratoryReport({ ...PARAMS, apiKey: "key\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getClinicalLaboratoryReport(PARAMS)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins the configured base path with the operation path", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/aiimspatna/v3/" });
    await client.getClinicalLaboratoryReport(PARAMS);

    expect(mock.calls[0]?.url).toBe("https://example.test/aiimspatna/v3/labrp/certificate");
  });

  test("callOperation dispatches the labrp operation and rejects unknown ids", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });
    await client.callOperation("labrp", PARAMS);

    expect(mock.calls.length).toBe(1);
    await expect(client.callOperation("unknown", PARAMS)).rejects.toThrow("Unknown operationId");
  });

  test("buildCertificateRequest validates and shapes the payload", () => {
    const body = buildCertificateRequest(PARAMS);
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
    expect(body.consentArtifact).toBeUndefined();
    expect(() => buildCertificateRequest({ ...PARAMS, txnId: "bad" })).toThrow("txnId must be in UUID format");
  });
});

describe("MCP tool handlers", () => {
  test("labrp_certificate handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const tool = createLabrpTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(PARAMS);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toBe('{"ok":true}');
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters.FullName).toBe("Sunil Kumar");
  });

  test("labrp schema rejects missing certificate parameters", () => {
    const { certificateParameters: _omitted, ...rest } = PARAMS;
    expect(labrpInput.safeParse(rest).success).toBe(false);
  });

  test("labrp schema rejects unsupported formats and unknown properties", () => {
    expect(labrpInput.safeParse({ ...PARAMS, format: "xml" }).success).toBe(false);
    expect(labrpInput.safeParse({ ...PARAMS, unexpected: true }).success).toBe(false);
    expect(labrpInput.safeParse({ ...PARAMS, txnId: "not-a-uuid" }).success).toBe(false);
  });

  test("labrp schema accepts a full consent artifact", () => {
    expect(labrpInput.safeParse({ ...PARAMS, consentArtifact: SAMPLE_CONSENT }).success).toBe(true);
  });

  test("labrp handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createLabrpTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(PARAMS)).rejects.toBeInstanceOf(ApiError);
  });
});
