import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DgcerCertificateRequest,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

function pdf(payload = "%PDF-1.4 certificate"): Response {
  return new Response(payload, { status: 200, headers: { "Content-Type": "application/pdf" } });
}

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const validRequest: DgcerCertificateRequest = {
  txnId: TXN_ID,
  format: "pdf",
  certificateParameters: { RROLL: "M20XXXX1", FullName: "Sunil Kumar" },
};

const consentArtifact = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer-1" },
    dataProvider: { id: "provider-1" },
    purpose: { description: "Certificate pull" },
    user: { idType: "AADHAAR", idNumber: "1234", mobile: "9999999999", email: "user@example.test" },
    data: { id: "data-1" },
    permission: {
      access: "read",
      dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-12-31T00:00:00.000Z" },
      frequency: { unit: "MONTH", value: 1, repeats: 1 },
    },
  },
  signature: { signature: "sig" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /dgcer/certificate"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("posts the certificate request body and returns the PDF bytes", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new OrchidClient({ fetch });
    const doc = await client.dgcerCertificate(validRequest);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://apisetu.gov.in/aiimsrishikesh/v3/dgcer/certificate");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toContain("application/pdf");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(validRequest);
    expect(doc.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(doc.bytes)).toStartWith("%PDF-1.4");
    expect(doc.json).toBeUndefined();
  });

  test("sends API key and client id headers", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch, apiKey: "key-123", clientId: "client-456" });
    await client.dgcerCertificate(validRequest);
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBe("key-123");
    expect(calls[0]?.headers.get("X-APISETU-CLIENTID")).toBe("client-456");
  });

  test("merges custom headers and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/api/v3/",
      headers: { "X-Trace": "abc" },
    });
    await client.dgcerCertificate(validRequest);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/dgcer/certificate");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("forwards consent artifact and decodes JSON responses", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ certificate: "ok" }, 200, { "Content-Type": "application/json" })
    );
    const client = new OrchidClient({ fetch });
    const doc = await client.dgcerCertificate({ ...validRequest, consentArtifact });
    expect(JSON.parse(calls[0]?.body ?? "{}").consentArtifact.consent.consentId).toBe(
      consentArtifact.consent.consentId
    );
    expect(doc.json).toEqual({ certificate: "ok" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "service_unavailable" }, 429, { "Retry-After": "0" })
        : pdf()
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const doc = await client.dgcerCertificate(validRequest);
    expect(calls).toHaveLength(2);
    expect(doc.contentType).toBe("application/pdf");
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.dgcerCertificate(validRequest).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "service_unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid_authentication" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.dgcerCertificate(validRequest)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.dgcerCertificate(validRequest, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe header values and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => pdf());
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.dgcerCertificate(validRequest)).rejects.toThrow("Invalid CRLF");
    const ftpClient = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/dgcer/certificate")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /dgcer/certificate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("dgcer_certificate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dgcer_certificate");
    if (!tool) {
      throw new Error("dgcer_certificate tool missing");
    }
    const result = await tool.handler(validRequest);
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.contentType).toBe("application/pdf");
    expect(payload.byteLength).toBeGreaterThan(0);
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "record_not_found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("dgcer_certificate", { txnId: "not-a-uuid", format: "pdf" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dgcer_certificate", validRequest);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => pdf()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
