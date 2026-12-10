import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApMcClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const BASE_URL = "https://apisetu.gov.in/apmcservices/v3";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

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

function pdf(body = "%PDF-1.4 certificate"): Response {
  return new Response(body, { status: 200, headers: { "Content-Type": "application/pdf" } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /apmcl/certificate",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("apmcl");
  });
});

describe("ApMcClient", () => {
  test("posts the certificate request to /apmcl/certificate with auth headers", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new ApMcClient({ fetch, apiKey: "test-key", clientId: "test-client" });
    const result = await client.getApmcLicenseCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: "123456789" },
    });

    expect(result.contentType).toBe("application/pdf");
    expect(result.data).toBe("%PDF-1.4 certificate");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe(`${BASE_URL}/apmcl/certificate`);
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("test-key");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("test-client");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: "123456789" },
    });
  });

  test("omits auth headers when no credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getApmcLicenseCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: "1" },
    });
    const call = calls[0];
    expect(call?.url).toBe("https://example.test/api/apmcl/certificate");
    expect(call?.headers.has("X-APISETU-APIKEY")).toBe(false);
    expect(call?.headers.has("X-APISETU-CLIENTID")).toBe(false);
  });

  test("rejects a non-UUID transaction id before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new ApMcClient({ fetch });
    await expect(
      client.getApmcLicenseCertificate({
        txnId: "not-a-uuid",
        format: "pdf",
        certificateParameters: { DocumentNumber: "1" },
      })
    ).rejects.toThrow("txnId must be a UUID");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "too_many_requests" }, 429, { "Retry-After": "0" }) : pdf()
    );
    const client = new ApMcClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getApmcLicenseCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: "1" },
    });
    expect(result.data).toBe("%PDF-1.4 certificate");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: "service_unavailable", errorDescription: "Publisher service is temporarily unavailable" }, 503)
    );
    const client = new ApMcClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getApmcLicenseCertificate({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { DocumentNumber: "1" },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({
        error: "service_unavailable",
        errorDescription: "Publisher service is temporarily unavailable",
      });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid_authentication" }, 401));
    const client = new ApMcClient({ fetch, maxRetries: 3 });
    await expect(
      client.getApmcLicenseCertificate({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { DocumentNumber: "1" },
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApMcClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getApmcLicenseCertificate(
        { txnId: TXN_ID, format: "pdf", certificateParameters: { DocumentNumber: "1" } },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new ApMcClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apmcl/certificate")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /apmcl/certificate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("apmcl_certificate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const tools = createMcpTools(new ApMcClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "apmcl_certificate");
    if (!tool) {
      throw new Error("apmcl_certificate tool missing");
    }
    const result = await tool.handler({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: "123456789" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      contentType: "application/pdf",
      data: "%PDF-1.4 certificate",
    });
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "record_not_found" }, 404));
    const server = createMcpServer(new ApMcClient({ fetch }));
    const invalid = await server.callTool("apmcl_certificate", { txnId: TXN_ID, format: "xml" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("apmcl_certificate", {
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: { DocumentNumber: "1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ApMcClient({ fetch: mockFetch(() => pdf()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
