import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TransportApClient,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const PDF_BYTES = "%PDF-1.4 mock transport certificate";
const AUTH = { apiKey: "key-1", clientId: "client-1" };
const DL_PARAMS = { dlno: "TN0119920009646", UID: "123412341234", FullName: "Sunil Kumar", DOB: "31-12-1980" };
const RC_PARAMS = { reg_no: "DL01AA0101", chasis_no: "MBLKC12EFBGJ08420", UID: "123412341234", FullName: "Sunil Kumar" };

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
  test("SDK_ENDPOINTS covers both APISetu transport operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const [dl, rc] = SDK_ENDPOINTS;
    expect(dl?.method).toBe("POST");
    expect(dl?.path).toBe("/drvlc/certificate");
    expect(dl?.operationId).toBe("drvlc");
    expect(dl?.parameters).toEqual(["dlno", "UID", "FullName", "DOB"]);
    expect(rc?.method).toBe("POST");
    expect(rc?.path).toBe("/rvcer/certificate");
    expect(rc?.operationId).toBe("rvcer");
    expect(rc?.parameters).toEqual(["reg_no", "chasis_no", "UID", "FullName"]);
  });

  test("MCP_TOOLS mirrors the SDK manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("transportap_drvlc")?.path).toBe("/drvlc/certificate");
    expect(findTool("transportap_rvcer")?.path).toBe("/rvcer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/transportap/v3");
  });
});

describe("TransportApClient", () => {
  test("posts the driving license request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request(
      "drvlc",
      { txnId: TXN_ID, format: "pdf", certificateParameters: DL_PARAMS },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/drvlc/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DL_PARAMS,
    });
  });

  test("posts the vehicle registration request on its own path", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new TransportApClient({ fetch: mock.fetch });
    await client.request("rvcer", { txnId: TXN_ID, format: "xml", certificateParameters: RC_PARAMS }, AUTH);

    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rvcer/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters.reg_no).toBe("DL01AA0101");
  });

  test("honours a custom base url and forwards the consent artifact", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new TransportApClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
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
      "drvlc",
      { txnId: TXN_ID, format: "pdf", certificateParameters: DL_PARAMS, consentArtifact },
      AUTH
    );

    expect(mock.calls[0]?.url).toBe("https://example.test/v3/drvlc/certificate");
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ CertificateData: { DrivingLicense: { code: "NT" } } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request(
      "drvlc",
      { txnId: TXN_ID, format: "xml", certificateParameters: DL_PARAMS },
      AUTH
    );

    expect(result.json).toEqual({ CertificateData: { DrivingLicense: { code: "NT" } } });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request(
      "rvcer",
      { txnId: TXN_ID, format: "pdf", certificateParameters: RC_PARAMS },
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
      "drvlc",
      { txnId: TXN_ID, format: "pdf", certificateParameters: DL_PARAMS },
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
      .request("drvlc", { txnId: TXN_ID, format: "pdf", certificateParameters: DL_PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .request("rvcer", { txnId: TXN_ID, format: "pdf", certificateParameters: RC_PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects invalid input before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const valid = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: DL_PARAMS };

    await expect(client.request("drvlc", valid, { apiKey: "", clientId: "c" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.request("drvlc", valid, { apiKey: "k", clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    await expect(client.request("drvlc", { ...valid, txnId: "" }, AUTH)).rejects.toThrow("txnId is required");
    await expect(
      client.request("drvlc", { ...valid, certificateParameters: { dlno: "TN0119920009646" } }, AUTH)
    ).rejects.toThrow("certificateParameters.UID is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF and a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const request = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: DL_PARAMS };

    await expect(
      client.request("drvlc", request, { apiKey: "k\r\nX-Injected: 1", clientId: "c" })
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" }).request("drvlc", request, AUTH)
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("transportap_drvlc handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.operationId === "drvlc");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DL_PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/drvlc/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").txnId).toBe(TXN_ID);
  });

  test("transportap_rvcer handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.operationId === "rvcer");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: RC_PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rvcer/certificate`);
  });

  test("schemas reject non-uuid transaction ids, bad formats and unknown properties", () => {
    const tool = findTool("transportap_drvlc");
    expect(tool).toBeDefined();
    if (!tool) return;
    const base = { apiKey: "k", clientId: "c", format: "pdf", certificateParameters: DL_PARAMS };

    expect(tool.inputSchema.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, format: "json" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, certificateParameters: { UID: "123412341234" } }).success
    ).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createTools({ fetch: mock.fetch, baseDelayMs: 1 }).find((entry) => entry.operationId === "rvcer");
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf", certificateParameters: RC_PARAMS })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
