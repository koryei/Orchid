import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  UpmspClient,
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
const PDF_BYTES = "%PDF-1.4 mock upmsp marksheet";
const AUTH = { apiKey: "key-1", clientId: "client-1" };
const PARAMS = { FullName: "Sunil Kumar", rollno: "000XXXX", year: "2016" };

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
  test("SDK_ENDPOINTS covers every UPMSP marksheet operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const paths = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(paths).size).toBe(2);
    expect(paths).toContain("POST /hscer/certificate");
    expect(paths).toContain("POST /sscer/certificate");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.endsWith("/certificate")).toBe(true);
      expect(endpoint.parameters).toEqual(["rollno", "year", "FullName"]);
      expect(endpoint.formats).toEqual(["pdf"]);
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
    expect(findTool("upmsp_sscer")?.path).toBe("/sscer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/upmsp/v3");
  });
});

describe("UpmspClient", () => {
  test("posts the certificate request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request(
      "hscer",
      { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/hscer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
  });

  test("typed helpers route to their own path and honour a custom base url", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = new UpmspClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    await client.sscerCertificate({ txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH);
    await client.hscerCertificate(
      {
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { FullName: "Sunil Kumar", rollno: "000XXXX", year: "2013" },
      },
      AUTH
    );

    expect(mock.calls.map((call) => call.url)).toEqual([
      "https://example.test/v3/sscer/certificate",
      "https://example.test/v3/hscer/certificate",
    ]);
  });

  test("parses a JSON error response body", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch });

    const error = await client
      .request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: "record_not_found" });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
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
      "sscer",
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
      .request("hscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect(mock.calls.length).toBe(2);
  });

  test("rejects invalid input before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const valid = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: PARAMS };

    await expect(client.request("hscer", valid, { apiKey: "", clientId: "c" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.request("hscer", valid, { apiKey: "k", clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    await expect(client.request("hscer", { ...valid, txnId: "" }, AUTH)).rejects.toThrow(
      "txnId is required"
    );
    await expect(
      client.request(
        "hscer",
        { ...valid, format: "xml" as unknown as "pdf" },
        AUTH
      )
    ).rejects.toThrow('Unsupported format "xml" for hscer');
    await expect(
      client.request("hscer", { ...valid, certificateParameters: { FullName: "Sunil Kumar" } }, AUTH)
    ).rejects.toThrow("certificateParameters.rollno is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF and a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const request = { txnId: TXN_ID, format: "pdf" as const, certificateParameters: PARAMS };

    await expect(
      client.request("hscer", request, { apiKey: "k\r\nX-Injected: 1", clientId: "c" })
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" }).request(
        "hscer",
        request,
        AUTH
      )
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(
      client.request("sscer", { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS }, AUTH)
    ).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("upmsp_sscer handler validates input and calls the SDK client", async () => {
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
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.certificateParameters).toEqual(PARAMS);
  });

  test("schemas reject non-uuid transaction ids, bad formats and unknown properties", () => {
    const tool = findTool("upmsp_hscer");
    expect(tool).toBeDefined();
    if (!tool) return;
    const base = { apiKey: "k", clientId: "c", format: "pdf", certificateParameters: PARAMS };

    expect(tool.inputSchema.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, format: "xml" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ ...base, txnId: TXN_ID, certificateParameters: { year: "2016" } })
        .success
    ).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createTools({ fetch: mock.fetch, baseDelayMs: 1 }).find(
      (entry) => entry.operationId === "hscer"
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
