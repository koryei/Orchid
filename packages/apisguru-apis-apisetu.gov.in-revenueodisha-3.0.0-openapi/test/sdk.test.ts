import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  RevenueOdishaSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RecordsOfRightsInput,
  RegisteredDeedInput,
  createRecordsOfRightsTool,
  createRegisteredDeedTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const PDF_BYTES = "%PDF-1.4\n%%EOF\n";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";

const DEED_REQUEST = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  certificateParameters: {
    REGDNO: "110818XXXX9",
    UID: "123412341234",
    FullName: "Sunil Kumar",
    DOB: "31-12-1980",
  },
};

const ROR_REQUEST = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  certificateParameters: {
    level1: "Khordha",
    level2: "Bhubaneswar",
    level3: "Chandrasekharpur",
    khatano: "xxx1",
  },
};

const DEED_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  REGDNO: "110818XXXX9",
  UID: "123412341234",
  FullName: "Sunil Kumar",
  DOB: "31-12-1980",
};

const ROR_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: TXN_ID,
  format: "pdf" as const,
  level1: "Khordha",
  level2: "Bhubaneswar",
  level3: "Chandrasekharpur",
  khatano: "xxx1",
};

const CONSENT_ARTIFACT = {
  consent: {
    consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
    timestamp: "2024-01-01T00:00:00.000Z",
    dataConsumer: { id: "consumer" },
    dataProvider: { id: "provider" },
    purpose: { description: "Certificate verification" },
    user: {
      idType: "MOBILE",
      idNumber: "9876543210",
      mobile: "9876543210",
      email: "a@b.c",
    },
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
    return queue.shift() ?? jsonResponse({ error: "unexpected_call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /rdcer/certificate",
      "POST /ror1b/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["rdcer", "ror1b"]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("verify_registered_deed_copy")?.path).toBe("/rdcer/certificate");
    expect(findTool("verify_records_of_rights")?.path).toBe("/ror1b/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(2);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/revenueodisha/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("RevenueOdishaSdkClient", () => {
  test("posts the registered deed request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRegisteredDeedCopy(DEED_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/rdcer/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("test-api-key");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEED_REQUEST.certificateParameters,
    });
  });

  test("posts the records of rights request to its documented path", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getRecordsOfRights(ROR_REQUEST);

    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/ror1b/certificate`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters).toEqual(
      ROR_REQUEST.certificateParameters
    );
  });

  test("callOperation dispatches by operationId", async () => {
    const mock = makeFetch([pdfResponse(), pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.callOperation("rdcer", DEED_REQUEST);
    await client.callOperation("ror1b", ROR_REQUEST);
    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/rdcer/certificate`,
      `${DEFAULT_BASE_URL}/ror1b/certificate`,
    ]);
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getRegisteredDeedCopy({ ...DEED_REQUEST, consentArtifact: CONSENT_ARTIFACT });

    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("exposes the JSON body as text for json responses", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRecordsOfRights(ROR_REQUEST);

    expect(result.contentType).toBe("application/json");
    expect(JSON.parse(result.text)).toEqual({ ok: true });
  });

  test("parses the JSON error envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getRecordsOfRights(ROR_REQUEST).catch((err: unknown) => err);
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

    const result = await client.getRegisteredDeedCopy(DEED_REQUEST);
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

    await client.getRecordsOfRights(ROR_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getRegisteredDeedCopy({ ...DEED_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getRegisteredDeedCopy({ ...DEED_REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects missing certificate parameters", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getRegisteredDeedCopy({
        ...DEED_REQUEST,
        certificateParameters: { ...DEED_REQUEST.certificateParameters, REGDNO: "" },
      })
    ).rejects.toThrow("certificateParameters.REGDNO is required");

    await expect(
      client.getRecordsOfRights({
        ...ROR_REQUEST,
        certificateParameters: { ...ROR_REQUEST.certificateParameters, khatano: "" },
      })
    ).rejects.toThrow("certificateParameters.khatano is required");

    await expect(
      client.getRegisteredDeedCopy({ ...DEED_REQUEST, txnId: "" })
    ).rejects.toThrow("txnId is required");

    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getRecordsOfRights({ ...ROR_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getRegisteredDeedCopy(DEED_REQUEST)).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new RevenueOdishaSdkClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/revenueodisha/v3/",
    });

    await client.getRecordsOfRights(ROR_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/revenueodisha/v3/ror1b/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("registered deed tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createRegisteredDeedTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(DEED_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/rdcer/certificate`);
  });

  test("records of rights tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createRecordsOfRightsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(ROR_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/ror1b/certificate`);
  });

  test("schemas reject a non-UUID transaction id and unsupported format", () => {
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, txnId: "nope" }).success).toBe(false);
    expect(RecordsOfRightsInput.safeParse({ ...ROR_INPUT, txnId: "nope" }).success).toBe(false);
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, format: "xml" }).success).toBe(false);
    expect(RecordsOfRightsInput.safeParse({ ...ROR_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schemas reject unknown properties and empty fields", () => {
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, unexpected: true }).success).toBe(false);
    expect(RecordsOfRightsInput.safeParse({ ...ROR_INPUT, unexpected: true }).success).toBe(false);
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, apiKey: "" }).success).toBe(false);
    expect(RegisteredDeedInput.safeParse({ ...DEED_INPUT, REGDNO: "" }).success).toBe(false);
    expect(RecordsOfRightsInput.safeParse({ ...ROR_INPUT, khatano: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const wired = createRecordsOfRightsTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(wired.handler(ROR_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
