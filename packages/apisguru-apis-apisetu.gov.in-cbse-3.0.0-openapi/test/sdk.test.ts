import { describe, expect, test } from "bun:test";
import { ApiError, CbseClient, DEFAULT_BASE_URL, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const PDF_BYTES = "%PDF-1.4 mock cbse certificate";
const AUTH = { apiKey: "key-1", clientId: "client-1" };
const PARAMS = { FullName: "Sunil Kumar", rollno: "1100040", year: "2016" };

function pdfResponse(body = PDF_BYTES, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/pdf", ...headers } });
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
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every CBSE certificate operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const paths = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(paths).size).toBe(16);
    expect(paths).toContain("POST /hpcer/certificate");
    expect(paths).toContain("POST /hscer/certificate");
    expect(paths).toContain("POST /sscer/certificate");
    expect(paths).toContain("POST /tetms/certificate");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.endsWith("/certificate")).toBe(true);
    }
  });

  test("MCP_TOOLS mirrors the SDK manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.operationId === endpoint.operationId);
      expect(tool).toBeDefined();
      expect(tool?.method).toBe(endpoint.method);
      expect(tool?.path).toBe(endpoint.path);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("cbse_sscer")?.path).toBe("/sscer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(16);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/cbse/v3");
  });
});

describe("CbseClient", () => {
  test("posts the certificate request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request(
      "hpcer",
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/hpcer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
  });

  test("routes each operation to its own path and honours a custom base url", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse(), pdfResponse()]);
    const client = new CbseClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    await client.request("sscer", { txnId: TXN_ID, format: "xml", certificateParameters: PARAMS }, AUTH);
    await client.request(
      "tetcr",
      {
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { FullName: "Sunil Kumar", rollno: "X1000XXX", year_month: "2018-DEC" },
      },
      AUTH
    );
    await client.request("ntltr", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH);

    expect(mock.calls.map((call) => call.url)).toEqual([
      "https://example.test/v3/sscer/certificate",
      "https://example.test/v3/tetcr/certificate",
      "https://example.test/v3/ntltr/certificate",
    ]);
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ CertificateData: { result: "PASS" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request(
      "sscer",
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS },
      AUTH
    );

    expect(result.json).toEqual({ CertificateData: { result: "PASS" } });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request(
      "hscer",
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 then 502 before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request(
      "ssmgr",
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("gives up with ApiError after exhausting retries on 503", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "service_unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await client
      .request("skhsc", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .request("spcer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects invalid input before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const valid = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: PARAMS };

    await expect(client.request("hpcer", valid, { apiKey: "", clientId: "c" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.request("hpcer", valid, { apiKey: "k", clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    await expect(client.request("hpcer", { ...valid, txnId: "" }, AUTH)).rejects.toThrow(
      "txnId is required"
    );
    await expect(client.request("hpcer", { ...valid, format: "xml" }, AUTH)).rejects.toThrow(
      'Unsupported format "xml" for hpcer'
    );
    await expect(
      client.request("hpcer", { ...valid, certificateParameters: { FullName: "Sunil Kumar" } }, AUTH)
    ).rejects.toThrow("certificateParameters.year is required");
    await expect(
      client.request("tetms", { ...valid, certificateParameters: { FullName: "Sunil Kumar", rollno: "X1" } }, AUTH)
    ).rejects.toThrow("certificateParameters.year_month is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF and a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const request = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: PARAMS };

    await expect(
      client.request("hpcer", request, { apiKey: "k\r\nX-Injected: 1", clientId: "c" })
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" }).request("hpcer", request, AUTH)
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("cbse_sscer handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.operationId === "sscer");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/sscer/certificate`);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("xml");
  });

  test("schemas reject non-uuid transaction ids, bad formats and unknown properties", () => {
    const tool = findTool("cbse_hpcer");
    expect(tool).toBeDefined();
    if (!tool) return;
    const base = { apiKey: "k", clientId: "c", format: "pdf", certificateParameters: PARAMS };

    expect(tool.inputSchema.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, format: "xml" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, certificateParameters: { year: "2016" } }).success
    ).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createTools({ fetch: mock.fetch, baseDelayMs: 1 }).find(
      (entry) => entry.operationId === "ntmks"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(
      tool.handler({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: PARAMS,
      })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
