import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BajajAllianzClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { CertificateInput, MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const PDF_BYTES = "%PDF-1.4 mock insurance certificate";

const EXPECTED_ENDPOINTS: readonly { method: string; path: string; operationId: string }[] = [
  { method: "POST", path: "/cripc/certificate", operationId: "cripc" },
  { method: "POST", path: "/cvipc/certificate", operationId: "cvipc" },
  { method: "POST", path: "/cyipc/certificate", operationId: "cyipc" },
  { method: "POST", path: "/hlipc/certificate", operationId: "hlipc" },
  { method: "POST", path: "/hmipc/certificate", operationId: "hmipc" },
  { method: "POST", path: "/tripc/certificate", operationId: "tripc" },
  { method: "POST", path: "/twipc/certificate", operationId: "twipc" },
];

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
  test("SDK_ENDPOINTS covers all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(EXPECTED_ENDPOINTS.length);
    for (const expected of EXPECTED_ENDPOINTS) {
      const found = SDK_ENDPOINTS.find(
        (entry) => entry.method === expected.method && entry.path === expected.path
      );
      expect(found).toBeDefined();
      expect(found?.operationId).toBe(expected.operationId);
    }
  });

  test("MCP_TOOLS covers all 7 OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(EXPECTED_ENDPOINTS.length);
    for (const expected of EXPECTED_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === expected.method && entry.path === expected.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(expected.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(findTool("get_car_insurance_policy")?.path).toBe("/cripc/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(MCP_TOOLS.length);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/bajajallianz/v3");
  });
});

describe("BajajAllianzClient", () => {
  test("posts the car policy request with APISetu auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.car(
      {
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { policy_number: "OG-XX-XXXX-XXXX-XXXXXXXX", FullName: "Sunil Kumar" },
      },
      { apiKey: "key-1", clientId: "client-1" }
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
      certificateParameters: {
        policy_number: "OG-XX-XXXX-XXXX-XXXXXXXX",
        FullName: "Sunil Kumar",
      },
    });
  });

  test("every insurance kind hits its own path", async () => {
    const mock = makeFetch(EXPECTED_ENDPOINTS.map(() => pdfResponse()));
    const client = new BajajAllianzClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/" });
    const kinds = [
      "car",
      "commercial_vehicle",
      "cyber",
      "health",
      "home",
      "travel",
      "two_wheeler",
    ] as const;
    for (const kind of kinds) {
      const result = await client.fetchCertificateByKind(
        kind,
        { txnId: TXN_ID, format: "pdf" },
        { apiKey: "k", clientId: "c" }
      );
      expect(result.contentType).toBe("application/pdf");
    }
    expect(mock.calls.map((call) => call.url)).toEqual(
      EXPECTED_ENDPOINTS.map((entry) => `https://example.test/v3${entry.path}`)
    );
  });

  test("parses a JSON certificate response", async () => {
    const mock = makeFetch([jsonResponse({ certificate: "data" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.health({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(result.json).toEqual({ certificate: "data" });
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.travel({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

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
    const result = await client.home({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" });

    expect(result.contentType).toBe("application/pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .cyber({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects missing credentials or transaction id before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.car({ txnId: TXN_ID, format: "pdf" }, { apiKey: "", clientId: "c" })
    ).rejects.toThrow("apiKey is required");
    await expect(
      client.car({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "" })
    ).rejects.toThrow("clientId is required");
    await expect(
      client.car({ txnId: "", format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.car({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k\r\nX-Injected: 1", clientId: "c" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(
      client.car({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = ((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      void input;
      return new Promise((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
        setTimeout(() => resolve(pdfResponse()), 1_000);
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0, baseDelayMs: 1 });

    await expect(
      client.car({ txnId: TXN_ID, format: "pdf" }, { apiKey: "k", clientId: "c" })
    ).rejects.toThrow();
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the SDK client", async () => {
    const mock = makeFetch(EXPECTED_ENDPOINTS.map(() => pdfResponse()));
    const tools = createMcpTools({ fetch: mock.fetch });
    expect(tools.length).toBe(EXPECTED_ENDPOINTS.length);

    for (const tool of tools) {
      const parsed = tool.inputSchema.safeParse({
        apiKey: "k",
        clientId: "c",
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: {
          policy_number: "OG-XX-XXXX-XXXX-XXXXXXXX",
          FullName: "Sunil Kumar",
        },
      });
      if (!parsed.success) {
        throw new Error(`tool ${tool.name} rejected valid input: ${parsed.error.message}`);
      }
      const result = await tool.handler(parsed.data);
      expect(result.contentType).toBe("application/pdf");
    }

    expect(mock.calls.length).toBe(EXPECTED_ENDPOINTS.length);
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.txnId).toBe(TXN_ID);
    expect(body.format).toBe("pdf");
    expect(body.certificateParameters.FullName).toBe("Sunil Kumar");
  });

  test("schema rejects a non-uuid transaction id, a bad format and unknown properties", () => {
    const base = { apiKey: "k", clientId: "c", format: "pdf" };
    expect(CertificateInput.safeParse({ ...base, txnId: "not-a-uuid" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID, format: "xml" }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID, unexpected: true }).success).toBe(false);
    expect(CertificateInput.safeParse({ ...base, txnId: TXN_ID }).success).toBe(true);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const tool = createMcpTools({ fetch: mock.fetch, baseDelayMs: 1 })[0];
    if (!tool) {
      throw new Error("expected at least one MCP tool");
    }

    await expect(
      tool.handler({ apiKey: "k", clientId: "c", txnId: TXN_ID, format: "pdf" })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
