import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  EDistrictKeralaSdkClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createCertificateTool, createMcpTools, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const PDF_BYTES = "%PDF-1.4\n%%EOF\n";

const CERT_PARAMS = { aplno: "564323", certno: "342567", sccd: "QASE5" };

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
  ...CERT_PARAMS,
};

const BASE_REQUEST = { ...BASE_INPUT, certificateParameters: CERT_PARAMS };

const CONSENT_ARTIFACT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer" },
    dataProvider: { id: "provider" },
    purpose: { description: "eDistrict Kerala certificate verification" },
    user: { idType: "MOBILE", idNumber: "9876543210", mobile: "9876543210", email: "a@b.c" },
    data: { id: "data-id" },
    permission: {
      access: "read",
      dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-01-31T00:00:00.000Z" },
      frequency: { unit: "MONTH", value: 1, repeats: 1 },
    },
  },
  signature: { signature: "signed" },
};

function pdfResponse(body = PDF_BYTES, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/pdf" } });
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
    return queue.shift() ?? jsonResponse({ error: "unexpected_call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(24);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("POST /cmcer/certificate");
    expect(keys).toContain("POST /incer/certificate");
    expect(keys).toContain("POST /rscer/certificate");
    expect(keys).toContain("POST /wwcer/certificate");
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/") && e.path.endsWith("/certificate"))).toBe(
      true
    );
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(`/${tool.operationId}/certificate`);
    }
    const keys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(findTool("get_income_certificate")?.path).toBe("/incer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(24);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/edistrictkerala/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("EDistrictKeralaSdkClient", () => {
  test("posts the certificate request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.residenceCertificate(BASE_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/rscer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: BASE_INPUT.txnId,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });
  });

  test("every SDK method targets its own documented path", async () => {
    const methods = [
      "communityCertificate",
      "conversionCertificate",
      "casteCertificate",
      "domicileCertificate",
      "dependencyCertificate",
      "destituteCertificate",
      "familyMembershipCertificate",
      "identificationCertificate",
      "interCasteMarriageCertificate",
      "incomeCertificate",
      "lifeCertificate",
      "legalHeirCertificate",
      "locationCertificate",
      "minorityCertificate",
      "nonRemarriageCertificate",
      "nativityCertificate",
      "oneAndSameCertificate",
      "possessionNonAttachmentCertificate",
      "possessionCertificate",
      "relationshipCertificate",
      "residenceCertificate",
      "solvencyCertificate",
      "valuationCertificate",
      "widowWidowerCertificate",
    ] as const;
    const mock = makeFetch(methods.map(() => pdfResponse()));
    const client = createClient({ fetch: mock.fetch });
    for (const name of methods) {
      await client[name](BASE_REQUEST);
    }
    expect(mock.calls.length).toBe(24);
    const expected = SDK_ENDPOINTS.map((e) => `${DEFAULT_BASE_URL}${e.path}`);
    expect(mock.calls.map((c) => c.url)).toEqual(expected);
  });

  test("call() dispatches by operation id and rejects unknown ids", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.call("incer", BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
    await expect(client.call("nope", BASE_REQUEST)).rejects.toThrow("Unknown operation: nope");
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.communityCertificate({ ...BASE_REQUEST, consentArtifact: CONSENT_ARTIFACT });

    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("parses the JSON error envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.incomeCertificate(BASE_REQUEST).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({
      error: "record_not_found",
      errorDescription: "No record found",
    });
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_authentication" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.casteCertificate(BASE_REQUEST);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await client.domicileCertificate(BASE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("gives up after exhausting retries on a 504", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
      jsonResponse({ error: "gateway_timeout" }, 504),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.lifeCertificate(BASE_REQUEST)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.incomeCertificate({ ...BASE_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.incomeCertificate({ ...BASE_REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an incomplete certificate parameter block", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.incomeCertificate({
        ...BASE_REQUEST,
        certificateParameters: { ...CERT_PARAMS, aplno: "" },
      })
    ).rejects.toThrow("certificateParameters.aplno is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.incomeCertificate({ ...BASE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.incomeCertificate(BASE_REQUEST)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new EDistrictKeralaSdkClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/edistrictkerala/v3/",
    });

    await client.solvencyCertificate(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/edistrictkerala/v3/slcer/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("certificate tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createCertificateTool(
      {
        operationId: "incer",
        name: "get_income_certificate",
        certificate: "Income Certificate",
        summary: "Fetch an Income Certificate.",
      },
      { fetch: mock.fetch }
    );
    const parsed = tool.inputSchema.safeParse(BASE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/incer/certificate`);
  });

  test("every MCP tool handler reaches its endpoint through the SDK", async () => {
    const mock = makeFetch(MCP_TOOLS.map(() => pdfResponse()));
    const tools = createMcpTools({ fetch: mock.fetch });
    for (const tool of tools) {
      const parsed = tool.inputSchema.safeParse(BASE_INPUT);
      expect(parsed.success).toBe(true);
      if (!parsed.success) continue;
      await tool.handler(parsed.data);
    }
    expect(mock.calls.map((c) => c.url)).toEqual(
      SDK_ENDPOINTS.map((e) => `${DEFAULT_BASE_URL}${e.path}`)
    );
  });

  test("schema rejects a non-UUID transaction id", () => {
    const tool = MCP_TOOLS[0];
    expect(tool?.inputSchema.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    const tool = MCP_TOOLS[0];
    expect(tool?.inputSchema.safeParse({ ...BASE_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    const tool = MCP_TOOLS[0];
    expect(tool?.inputSchema.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...BASE_INPUT, sccd: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = MCP_TOOLS[0];
    if (!tool) throw new Error("missing tool");
    const boundTool = createCertificateTool(
      {
        operationId: tool.operationId,
        name: tool.name,
        certificate: "Community Certificate",
        summary: tool.description,
      },
      { fetch: mock.fetch, baseDelayMs: 1 }
    );

    await expect(boundTool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
