import { describe, expect, test } from "bun:test";
import { ApiError, DEFAULT_BASE_URL, SDK_ENDPOINTS, SebaClient, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const PDF_BYTES = "%PDF-1.4 mock seba certificate";
const AUTH = { apiKey: "key-1", clientId: "client-1" };
const PARAMS = { Name: "Abdul Khan", MName: "Sana Khan", Cent: "B18-006", RROLL: "XXX6", YEAR: "2018" };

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
  test("SDK_ENDPOINTS covers the SEBA Class X marksheet operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/sscer/certificate");
    expect(endpoint?.operationId).toBe("sscer");
    expect(endpoint?.parameters).toEqual(["Name", "MName", "Cent", "RROLL", "YEAR"]);
  });

  test("MCP_TOOLS mirrors the SDK manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/sscer/certificate");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("sebaonline_sscer")?.path).toBe("/sscer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/sebaonline/v3");
  });
});

describe("SebaClient", () => {
  test("posts the certificate request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH);

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/sscer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
  });

  test("honours a custom base url and forwards the consent artifact", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new SebaClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    const consentArtifact = {
      consent: {
        consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
        timestamp: "2023-01-01T00:00:00.000Z",
        dataConsumer: { id: "consumer" },
        dataProvider: { id: "provider" },
        purpose: { description: "Certificate verification" },
        user: { idType: "mobile", idNumber: "9999999999", mobile: "9999999999", email: "a@example.test" },
        data: { id: "data-1" },
        permission: {
          access: "read",
          dateRange: { from: "2023-01-01T00:00:00.000Z", to: "2023-02-01T00:00:00.000Z" },
          frequency: { unit: "day", value: 1, repeats: 1 },
        },
      },
      signature: { signature: "sig" },
    };
    await client.request(
      "sscer",
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS, consentArtifact },
      AUTH
    );

    expect(mock.calls[0]?.url).toBe("https://example.test/v3/sscer/certificate");
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ CertificateData: { result: "PASS" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH);

    expect(result.json).toEqual({ CertificateData: { result: "PASS" } });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH);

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
    const result = await client.request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH);

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("gives up with ApiError after exhausting retries on 503", async () => {
    const mock = makeFetch([jsonResponse({ error: "service_unavailable" }, 503), jsonResponse({ error: "service_unavailable" }, 503)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await client
      .request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects invalid input before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const valid = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: PARAMS };

    await expect(client.request("sscer", valid, { apiKey: "", clientId: "c" })).rejects.toThrow("apiKey is required");
    await expect(client.request("sscer", valid, { apiKey: "k", clientId: "" })).rejects.toThrow("clientId is required");
    await expect(client.request("sscer", { ...valid, txnId: "" }, AUTH)).rejects.toThrow("txnId is required");
    await expect(
      client.request("sscer", { ...valid, certificateParameters: { Name: "Abdul Khan" } }, AUTH)
    ).rejects.toThrow("certificateParameters.MName is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF and a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const request = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: PARAMS };

    await expect(client.request("sscer", request, { apiKey: "k\r\nX-Injected: 1", clientId: "c" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" }).request("sscer", request, AUTH)
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("sebaonline_sscer handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.operationId === "sscer");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/sscer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").txnId).toBe(TXN_ID);
  });

  test("schemas reject non-uuid transaction ids, bad formats and unknown properties", () => {
    const tool = findTool("sebaonline_sscer");
    expect(tool).toBeDefined();
    if (!tool) return;
    const base = { apiKey: "k", clientId: "c", format: "pdf", certificateParameters: PARAMS };

    expect(tool.inputSchema.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, format: "xml" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, certificateParameters: { YEAR: "2018" } }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createTools({ fetch: mock.fetch, baseDelayMs: 1 }).find((entry) => entry.operationId === "sscer");
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
