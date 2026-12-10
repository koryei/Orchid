import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CertificateRequest,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

const PDF_TEXT = "%PDF-1.4 mbse certificate";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const PARAMS = { FullName: "Sunil Kumar", RROLL: "1401000089", year: "2018" };

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function pdf(text = PDF_TEXT, status = 200): Response {
  return new Response(text, {
    status,
    headers: { "Content-Type": "application/pdf" },
  });
}

function request(overrides: Partial<CertificateRequest> = {}): CertificateRequest {
  return { txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS, ...overrides };
}

const OPERATIONS: readonly { method: string; call: (c: OrchidClient) => Promise<unknown> }[] = [
  { method: "class12PassingCertificate", call: (c) => c.class12PassingCertificate(request()) },
  { method: "class12Marksheet", call: (c) => c.class12Marksheet(request()) },
  { method: "class10PassingCertificate", call: (c) => c.class10PassingCertificate(request()) },
  { method: "class10Marksheet", call: (c) => c.class10Marksheet(request()) },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /hpcer/certificate",
      "POST /hscer/certificate",
      "POST /spcer/certificate",
      "POST /sscer/certificate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("exposes one method per manifest entry", () => {
    const client = createClient();
    for (const operation of OPERATIONS) {
      expect(typeof client[operation.method as keyof OrchidClient]).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("class12PassingCertificate posts the JSON body and returns the certificate bytes", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new OrchidClient({ fetch, apiKey: "key-1", clientId: "client-1" });
    const result = await client.class12PassingCertificate(request());

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apisetu.gov.in/mbse/v3/hpcer/certificate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(calls[0]?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: PARAMS,
    });
    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
  });

  test("every certificate method targets its own OpenAPI path", async () => {
    for (const [index, operation] of OPERATIONS.entries()) {
      const { fetch, calls } = mockFetch(() => pdf());
      await operation.call(new OrchidClient({ fetch }));
      expect(calls[0]?.url).toBe(`https://apisetu.gov.in/mbse/v3${SDK_ENDPOINTS[index]?.path ?? ""}`);
      expect(calls[0]?.method).toBe("POST");
    }
  });

  test("omits optional body members that were not supplied", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch });
    await client.class10Marksheet({ txnId: TXN_ID, format: "pdf" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ txnId: TXN_ID, format: "pdf" });
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : pdf()
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.class12Marksheet(request());
    expect(calls).toHaveLength(2);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.class10PassingCertificate(request()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "service_unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors and keeps the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: "invalid_authentication", errorDescription: "Authentication failed" }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.class12Marksheet(request()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({
        error: "invalid_authentication",
        errorDescription: "Authentication failed",
      });
    }
    expect(calls).toHaveLength(1);
  });

  test("keeps a non-JSON error payload as raw text", async () => {
    const { fetch } = mockFetch(() => new Response("upstream exploded", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.class10Marksheet(request()).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => pdf());
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.class12PassingCertificate(request())).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts the request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.class12Marksheet(request(), { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/hpcer/certificate")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test/v3/" });
    const url = client.buildUrl("hpcer/certificate", { txn: TXN_ID, empty: "" });
    expect(url.toString()).toBe(`https://example.test/v3/hpcer/certificate?txn=${TXN_ID}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "pdf" }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "pdf", extra: true }).success).toBe(
        false
      );
      expect(tool.inputSchema.safeParse({ txnId: "nope", format: "pdf" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "xml" }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call and encodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    expect(tools).toHaveLength(4);
    for (const tool of tools) {
      const result = await tool.handler({ txnId: TXN_ID, format: "pdf", certificateParameters: PARAMS });
      expect(result.isError).toBeUndefined();
      const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
        contentType: string;
        status: number;
        byteLength: number;
        encoding: string;
        data: string;
      };
      expect(payload.contentType).toBe("application/pdf");
      expect(payload.status).toBe(200);
      expect(payload.byteLength).toBe(PDF_TEXT.length);
      expect(payload.encoding).toBe("base64");
      expect(atob(payload.data)).toBe(PDF_TEXT);
    }
    expect(calls).toHaveLength(4);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/mbse/v3/hpcer/certificate",
      "/mbse/v3/hscer/certificate",
      "/mbse/v3/spcer/certificate",
      "/mbse/v3/sscer/certificate",
    ]);
  });

  test("handlers report schema violations and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_parameter" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("class12_marksheet", { txnId: TXN_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("class12_marksheet", { txnId: TXN_ID, format: "pdf" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => pdf()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toBe("apisguru-apis-apisetu.gov.in-mbse-3.0.0-openapi");
    expect(server.version).toBe("3.0.0");
  });
});
