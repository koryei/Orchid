import { describe, expect, test } from "bun:test";
import {
  BhartiAxaClient,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CertificateRequestInput,
  MCP_TOOLS,
  createHealthInsurancePolicyTool,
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

const PDF_BYTES = "%PDF-1.4 mock insurance certificate";

const AUTH = { apiKey: "key-1", clientId: "client-1" };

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
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /cripc/certificate",
      "POST /cvipc/certificate",
      "POST /hlipc/certificate",
      "POST /tripc/certificate",
      "POST /twipc/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "cripc",
      "cvipc",
      "hlipc",
      "tripc",
      "twipc",
    ]);
  });

  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(5);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_health_insurance_policy")?.path).toBe("/hlipc/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(5);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/bhartiaxagi/v3");
  });
});

describe("BhartiAxaClient", () => {
  test("posts the car insurance certificate request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchCarInsurancePolicy(
      {
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { PolicyNumber: "J9132102", FullName: "Sunil Kumar" },
      },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);
    expect(result.json).toBeUndefined();

    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/cripc/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { PolicyNumber: "J9132102", FullName: "Sunil Kumar" },
    });
  });

  test("every operation alias hits its own path", async () => {
    const mock = makeFetch([
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
      pdfResponse(),
    ]);
    const client = new BhartiAxaClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    const params = { txnId: TXN_ID, format: "pdf" as const };

    await client.cripc(params, AUTH);
    await client.cvipc(params, AUTH);
    await client.hlipc(params, AUTH);
    await client.tripc(params, AUTH);
    await client.twipc(params, AUTH);

    expect(mock.calls.map((call) => call.url)).toEqual([
      "https://example.test/v3/cripc/certificate",
      "https://example.test/v3/cvipc/certificate",
      "https://example.test/v3/hlipc/certificate",
      "https://example.test/v3/tripc/certificate",
      "https://example.test/v3/twipc/certificate",
    ]);
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.fetchTravelInsurancePolicy(
      { txnId: TXN_ID, format: "pdf" },
      AUTH
    );

    expect(result.json).toEqual({ certificate: "data" });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.fetchHealthInsurancePolicy(
      { txnId: TXN_ID, format: "pdf" },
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
    const result = await client.fetchTwoWheelerInsurancePolicy(
      { txnId: TXN_ID, format: "pdf" },
      AUTH
    );

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .fetchCommercialVehicleInsurancePolicy({ txnId: TXN_ID, format: "pdf" }, AUTH)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.fetchCarInsurancePolicy({ txnId: TXN_ID, format: "pdf" }, { apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.fetchCarInsurancePolicy({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    await expect(
      client.fetchCarInsurancePolicy({ txnId: "", format: "pdf" }, AUTH)
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.fetchCarInsurancePolicy(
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
      client.fetchCarInsurancePolicy({ txnId: TXN_ID, format: "pdf" }, AUTH)
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_health_insurance_policy handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createHealthInsurancePolicyTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      apiKey: "k",
      clientId: "c",
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { PolicyNumber: "J9132102", FullName: "Sunil Kumar" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/hlipc/certificate`);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
  });

  test("every MCP tool handler dispatches to its declared path", async () => {
    const originalFetch = globalThis.fetch;
    try {
      for (const tool of MCP_TOOLS) {
        const mock = makeFetch([pdfResponse()]);
        globalThis.fetch = mock.fetch;
        const result = await tool.handler({
          apiKey: "k",
          clientId: "c",
          txnId: TXN_ID,
          format: "pdf",
        });
        expect(result.contentType).toBe("application/pdf");
        expect(mock.calls.length).toBe(1);
        expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}${tool.path}`);
        expect(mock.calls[0]?.method).toBe(tool.method);
      }
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("schema rejects a non-uuid transaction id and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(CertificateRequestInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(
      CertificateRequestInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success
    ).toBe(false);
    expect(CertificateRequestInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createHealthInsurancePolicyTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
