import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  RajasthanRajeduboardClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CertificateInput,
  MCP_TOOLS,
  createClassXMarksheetTool,
  createClassXiiMarksheetTool,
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

const PDF_BYTES = "%PDF-1.4 mock marksheet";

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
  test("SDK_ENDPOINTS and MCP_TOOLS cover both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`)).toEqual([
      "POST /hscer/certificate hscer",
      "POST /sscer/certificate sscer",
    ]);
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_class_xii_marksheet")?.path).toBe("/hscer/certificate");
    expect(findTool("get_class_x_marksheet")?.path).toBe("/sscer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/rajasthanrajeduboard/v3");
  });
});

describe("RajasthanRajeduboardClient", () => {
  test("posts the Class XII marksheet request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchClassXiiMarksheet(
      {
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { ROLL: "2500000", CNAME: "Your Name", YEAR: "2019" },
      },
      { apiKey: "key-1", clientId: "client-1" }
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
      certificateParameters: { ROLL: "2500000", CNAME: "Your Name", YEAR: "2019" },
    });
  });

  test("sscer alias posts to /sscer/certificate and honours the base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new RajasthanRajeduboardClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v3/",
    });
    const result = await client.sscer(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe("https://example.test/v3/sscer/certificate");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchClassXMarksheet(
      { txnId: TXN_ID, format: "pdf" },
      { apiKey: "k", clientId: "c" }
    );

    expect(result.json).toEqual({ certificate: "data" });
    expect(result.contentType).toBe("application/json");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.hscer(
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
    const result = await client.hscer(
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
      .hscer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: "record_not_found" });
    expect(mock.calls.length).toBe(1);
  });

  test("rejects missing credentials and transaction id before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.hscer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.hscer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    await expect(
      client.hscer({ txnId: "", format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.hscer(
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
      client.hscer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_class_x_marksheet handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createClassXMarksheetTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { ROLL: "1300009", CNAME: "DEEPAK TANWAR", YEAR: "2019" },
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
  });

  test("every MCP tool handler executes against its own endpoint", async () => {
    const factories = [createClassXiiMarksheetTool, createClassXMarksheetTool];
    for (let i = 0; i < factories.length; i++) {
      const factory = factories[i];
      const expected = MCP_TOOLS[i];
      expect(factory).toBeDefined();
      expect(expected).toBeDefined();
      if (!factory || !expected) continue;
      const mock = makeFetch([pdfResponse()]);
      const tool = factory({ fetch: mock.fetch });
      expect(tool.path).toBe(expected.path);
      expect(tool.method).toBe(expected.method);

      const result = await tool.handler({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "pdf",
      });
      expect(result.contentType).toBe("application/pdf");
      expect(mock.calls.length).toBe(1);
      expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}${expected.path}`);
      expect(mock.calls[0]?.method).toBe("POST");
    }
  });

  test("schema rejects a non-uuid transaction id and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(CertificateInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(
      false
    );
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createClassXMarksheetTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
