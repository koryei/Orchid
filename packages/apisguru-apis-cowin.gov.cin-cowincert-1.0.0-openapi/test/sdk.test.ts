import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CowinCertClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

const PDF_TEXT = "%PDF-1.4 cowin vaccination certificate";
const BENEFICIARY = "1234-5678-9012";
const MOBILE = "9999999999";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /pdf/certificate"]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["getCertificatePdf"]);
  });
});

describe("CowinCertClient", () => {
  test("downloadCertificatePdf posts the JSON body and returns the certificate bytes", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new CowinCertClient({ fetch, accessToken: "token-1" });
    const result = await client.downloadCertificatePdf({
      beneficiaryId: BENEFICIARY,
      mobile: MOBILE,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://cowin.gov.cin/cert/external/pdf/certificate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      beneficiaryId: BENEFICIARY,
      mobile: MOBILE,
    });
    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
    expect(result.text).toBe(PDF_TEXT);
  });

  test("omits optional body members that were not supplied", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch });
    await client.downloadCertificatePdf({ mobile: MOBILE });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ mobile: MOBILE });
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : pdf()
    );
    const client = new CowinCertClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.downloadCertificatePdf({ beneficiaryId: BENEFICIARY });
    expect(calls).toHaveLength(2);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new CowinCertClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .downloadCertificatePdf({ mobile: MOBILE })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "service_unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 responses and keeps the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid_parameter" }, 400));
    const client = new CowinCertClient({ fetch, maxRetries: 3 });
    const error = await client
      .downloadCertificatePdf({ beneficiaryId: BENEFICIARY })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: "invalid_parameter" });
    }
    expect(calls).toHaveLength(1);
  });

  test("keeps a non-JSON error payload as raw text", async () => {
    const { fetch } = mockFetch(() => new Response("upstream exploded", { status: 500 }));
    const client = new CowinCertClient({ fetch, maxRetries: 0 });
    const error = await client
      .downloadCertificatePdf({ mobile: MOBILE })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => pdf());
    const client = new CowinCertClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.downloadCertificatePdf({ mobile: MOBILE })).rejects.toThrow(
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
    const client = new CowinCertClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.downloadCertificatePdf({ mobile: MOBILE }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out slow requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new CowinCertClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.downloadCertificatePdf({ mobile: MOBILE })).rejects.toThrow("timed out");
  });

  test("buildUrl rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new CowinCertClient({ baseUrl: "ftp://example.test" }).buildUrl("/pdf/certificate")
    ).toThrow("Unsupported protocol");
    const client = new CowinCertClient({ baseUrl: "https://example.test/cert/external/" });
    const url = client.buildUrl("pdf/certificate", { beneficiary: BENEFICIARY, empty: "" });
    expect(url.toString()).toBe(
      `https://example.test/cert/external/pdf/certificate?beneficiary=${BENEFICIARY}`
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /pdf/certificate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ mobile: MOBILE }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ beneficiaryId: BENEFICIARY, mobile: MOBILE }).success).toBe(
        true
      );
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ mobile: 42 }).success).toBe(false);
    }
  });

  test("get_certificate_pdf handler executes the SDK call and encodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const tools = createMcpTools(new CowinCertClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_certificate_pdf");
    if (!tool) {
      throw new Error("get_certificate_pdf tool missing");
    }
    const result = await tool.handler({ beneficiaryId: BENEFICIARY, mobile: MOBILE });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      contentType: string;
      byteLength: number;
      encoding: string;
      data: string;
    };
    expect(payload.contentType).toBe("application/pdf");
    expect(payload.byteLength).toBe(PDF_TEXT.length);
    expect(payload.encoding).toBe("base64");
    expect(atob(payload.data)).toBe(PDF_TEXT);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      beneficiaryId: BENEFICIARY,
      mobile: MOBILE,
    });
  });

  test("handler reports schema violations and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_parameter" }, 400));
    const server = createMcpServer(new CowinCertClient({ fetch }));
    const invalid = await server.callTool("get_certificate_pdf", { mobile: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_certificate_pdf", { mobile: MOBILE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(new CowinCertClient({ fetch: mockFetch(() => pdf()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-cowin.gov.cin-cowincert-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
