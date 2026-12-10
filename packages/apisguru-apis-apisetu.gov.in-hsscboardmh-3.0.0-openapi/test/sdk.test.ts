import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  HsscboardmhClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateResponse,
} from "../src/client.js";
import {
  CertificateInput,
  MCP_TOOLS,
  createMcpTools,
  createToolForPath,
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

const PDF_BYTES = "%PDF-1.4 mock certificate";

const AUTH = { apiKey: "key-1", clientId: "client-1" };

const PARAMS = {
  year: "2015",
  rollnumber: "P183286",
  exsession: "MAR",
  totalmarks: "389",
  FullName: "Sunil Kumar",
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
  test("SDK_ENDPOINTS and MCP_TOOLS cover every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path} ${e.operationId}`)).toEqual([
      "POST /hpcer/certificate hpcer",
      "POST /hscer/certificate hscer",
      "POST /spcer/certificate spcer",
      "POST /sscer/certificate sscer",
    ]);
    expect(MCP_TOOLS.length).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path.startsWith("/")).toBe(true);
    }
    expect(findTool("get_class_xii_marksheet")?.path).toBe("/hscer/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(4);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/hsscboardmh/v3");
  });
});

describe("HsscboardmhClient", () => {
  test("posts the Class XII passing certificate request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchClassXiiPassingCertificate(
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

  test("hscer alias honours a custom base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new HsscboardmhClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    const result = await client.hscer({ txnId: TXN_ID, format: "pdf" }, AUTH);

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls[0]?.url).toBe("https://example.test/v3/hscer/certificate");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("parses a JSON certificate response for the Class X passing certificate", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.spcer({ txnId: TXN_ID, format: "xml" }, AUTH);

    expect(result.json).toEqual({ certificate: "data" });
    expect(result.contentType).toBe("application/json");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/spcer/certificate`);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.sscer({ txnId: TXN_ID, format: "pdf" }, AUTH);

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
    const result = await client.hpcer({ txnId: TXN_ID, format: "pdf" }, AUTH);

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .hscer({ txnId: TXN_ID, format: "pdf" }, AUTH)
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
      client.hscer({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k\r\nX-Injected: 1", clientId: "c" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(client.hscer({ txnId: TXN_ID, format: "pdf" }, AUTH)).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hanging = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal) {
          signal.addEventListener("abort", () => reject(new Error("aborted by timeout")));
        }
      });
    };
    const client = createClient({
      fetch: hanging as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(client.hscer({ txnId: TXN_ID, format: "pdf" }, AUTH)).rejects.toThrow(
      "aborted by timeout"
    );
  });
});

describe("MCP tool handlers", () => {
  test("Class XII passing certificate handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createToolForPath("/hpcer/certificate", { fetch: mock.fetch });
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

    const result: CertificateResponse = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/hpcer/certificate`);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
    expect(body.certificateParameters.rollnumber).toBe("P183286");
  });

  test("every MCP tool handler executes against its own endpoint", async () => {
    for (const expected of MCP_TOOLS) {
      const mock = makeFetch([pdfResponse()]);
      const tool = createToolForPath(expected.path, { fetch: mock.fetch });
      expect(tool).toBeDefined();
      if (!tool) continue;
      expect(tool.method).toBe(expected.method);
      expect(tool.operationId).toBe(expected.operationId);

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
    expect(createToolForPath("/unknown/path")).toBeUndefined();
    expect(createMcpTools().length).toBe(4);
  });

  test("schema rejects a non-uuid transaction id, a bad format and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(CertificateInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID, format: "json" }).success).toBe(
      false
    );
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(
      false
    );
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
    expect(
      CertificateInput.safeParse({
        ...base,
        txnId: TXN_ID,
        certificateParameters: { ...PARAMS, rollnumber: "" },
      }).success
    ).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createToolForPath("/sscer/certificate", { fetch: mock.fetch, baseDelayMs: 1 });
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
