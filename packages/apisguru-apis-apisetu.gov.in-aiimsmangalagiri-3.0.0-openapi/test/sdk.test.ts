import { describe, expect, test } from "bun:test";
import {
  AiimsMangalagiriClient,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { LabReportInput, MCP_TOOLS, createLabReportTool, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const PDF_BYTES = "%PDF-1.4 mock laboratory report";

function pdfResponse(body = PDF_BYTES, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/pdf", ...headers },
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
    expect(findTool("get_clinical_laboratory_report")?.path).toBe("/labrp/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/aiimsmangalagiri/v3");
  });
});

describe("AiimsMangalagiriClient", () => {
  test("posts the certificate request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchLabReport(
      {
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: {
          MobileNoRQ: "REQ-1",
          FullName: "Sunil Kumar",
          DOB: "31-12-1980",
          GENDER: "M",
        },
      },
      { apiKey: "key-1", clientId: "client-1" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/labrp/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: {
        MobileNoRQ: "REQ-1",
        FullName: "Sunil Kumar",
        DOB: "31-12-1980",
        GENDER: "M",
      },
    });
  });

  test("labrp alias delegates to fetchLabReport and honours the base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new AiimsMangalagiriClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    const result = await client.labrp({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe("https://example.test/v3/labrp/certificate");
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(result.json).toEqual({ certificate: "data" });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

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
    const result = await client.fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    await expect(
      client.fetchLabReport({ txnId: "", format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.fetchLabReport(
        { txnId: TXN_ID, format: "pdf" },
        { apiKey: "k\r\nX-Injected: 1", clientId: "c" }
      )
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(
      client.fetchLabReport({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_clinical_laboratory_report handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createLabReportTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: {
        MobileNoRQ: "REQ-1",
        FullName: "Sunil Kumar",
        DOB: "31-12-1980",
        GENDER: "M",
      },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
  });

  test("schema rejects a non-uuid transaction id and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(LabReportInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(LabReportInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(false);
    expect(LabReportInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createLabReportTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
