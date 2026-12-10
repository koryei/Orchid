import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BiharBoardClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ClassXMarksheetInput,
  ClassXProvisionalCertificateInput,
  MCP_TOOLS,
  createClassXMarksheetTool,
  createClassXProvisionalCertificateTool,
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

const PDF_BYTES = "%PDF-1.4 mock bihar board certificate";

const CANDIDATE = {
  RROLL: "173XX23",
  RROLL_CODE: "11XX1",
  year: "2018,2019",
  FullName: "Sunil Kumar",
  DOB: "31-12-1980",
};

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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    expect(SDK_ENDPOINTS).toEqual([
      { method: "POST", path: "/sscer/certificate", operationId: "sscer" },
      { method: "POST", path: "/svcer/certificate", operationId: "svcer" },
    ]);

    expect(MCP_TOOLS.length).toBe(2);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_class_x_marksheet")?.path).toBe("/sscer/certificate");
    expect(findTool("get_class_x_provisional_certificate")?.path).toBe("/svcer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/biharboard/v3");
  });
});

describe("BiharBoardClient", () => {
  test("posts the Class X marksheet request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchSscerCertificate(
      { txnId: TXN_ID, format: "pdf", certificateParameters: CANDIDATE },
      { apiKey: "key-1", clientId: "client-1" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/sscer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CANDIDATE,
    });
  });

  test("posts the provisional certificate request to the svcer path", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchSvcerCertificate(
      { txnId: TXN_ID, format: "pdf", certificateParameters: CANDIDATE },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/svcer/certificate`);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("operationId aliases delegate and honour a custom base url", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = new BiharBoardClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    await client.sscer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });
    await client.svcer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(mock.calls[0]?.url).toBe("https://example.test/v3/sscer/certificate");
    expect(mock.calls[1]?.url).toBe("https://example.test/v3/svcer/certificate");
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchSscerCertificate(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.json).toEqual({ certificate: "data" });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchSscerCertificate(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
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
    const result = await client.fetchSvcerCertificate(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .fetchSscerCertificate({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects missing credentials or transaction id before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.fetchSscerCertificate({ txnId: TXN_ID, format: "pdf" }, { apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.fetchSscerCertificate({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    await expect(
      client.fetchSscerCertificate({ txnId: "", format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.fetchSscerCertificate(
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
      client.fetchSscerCertificate({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_class_x_marksheet validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createClassXMarksheetTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CANDIDATE,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/sscer/certificate`);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
    expect(body.certificateParameters.RROLL).toBe("173XX23");
  });

  test("get_class_x_provisional_certificate handler hits the svcer endpoint", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createClassXProvisionalCertificateTool({ fetch: mock.fetch });
    const result = await tool.handler({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
    });

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/svcer/certificate`);
  });

  test("schemas reject a non-uuid transaction id and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(ClassXMarksheetInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(
      ClassXMarksheetInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success
    ).toBe(false);
    expect(ClassXMarksheetInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
    expect(
      ClassXProvisionalCertificateInput.safeParse({ ...base, txnId: TXN_ID, format: "xml" }).success
    ).toBe(false);
    expect(ClassXProvisionalCertificateInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(
      true
    );
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createClassXMarksheetTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
