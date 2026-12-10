import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  NiosSdkClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ClassXIIMarksheetInput,
  MCP_TOOLS,
  createClassXIIMarksheetTool,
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

const ROLL_NO = "0010003015";
const YEAR = "2013";
const FULL_NAME = "Sunil Kumar";

const BASE_INPUT = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf" as const,
  RROLL: ROLL_NO,
  YEAR,
  FullName: FULL_NAME,
};

const BASE_REQUEST = {
  ...BASE_INPUT,
  certificateParameters: { RROLL: ROLL_NO, YEAR, FullName: FULL_NAME },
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
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /hscer/certificate",
      "POST /hsmgr/certificate",
      "POST /hvcer/certificate",
      "POST /sscer/certificate",
      "POST /ssmgr/certificate",
      "POST /svcer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "hscer",
      "hsmgr",
      "hvcer",
      "sscer",
      "ssmgr",
      "svcer",
    ]);
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("POST");
    }
    expect(findTool("get_class_xii_marksheet")?.path).toBe("/hscer/certificate");
    expect(findTool("get_class_xii_migration_certificate")?.path).toBe("/hsmgr/certificate");
    expect(findTool("get_class_xii_provisional_certificate")?.path).toBe("/hvcer/certificate");
    expect(findTool("get_class_x_marksheet")?.path).toBe("/sscer/certificate");
    expect(findTool("get_class_x_migration_certificate")?.path).toBe("/ssmgr/certificate");
    expect(findTool("get_class_x_provisional_certificate")?.path).toBe("/svcer/certificate");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(6);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/nios/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("NiosSdkClient", () => {
  test("posts the class XII marksheet request with auth headers", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getClassXIIMarksheet(BASE_REQUEST);

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_BYTES);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/hscer/certificate`);
    expect(call?.headers.get("X-APISETU-APIKEY")).toBe("test-api-key");
    expect(call?.headers.get("X-APISETU-CLIENTID")).toBe("test-client-id");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: BASE_INPUT.txnId,
      format: "pdf",
      certificateParameters: { RROLL: ROLL_NO, YEAR, FullName: FULL_NAME },
    });
  });

  test("every operation hits its own documented path", async () => {
    const mock = makeFetch(Array.from({ length: 6 }, () => pdfResponse()));
    const client = new NiosSdkClient({ fetch: mock.fetch });

    await client.getClassXIIMarksheet(BASE_REQUEST);
    await client.getClassXIIMigrationCertificate(BASE_REQUEST);
    await client.getClassXIIProvisionalCertificate(BASE_REQUEST);
    await client.getClassXMarksheet(BASE_REQUEST);
    await client.getClassXMigrationCertificate(BASE_REQUEST);
    await client.getClassXProvisionalCertificate(BASE_REQUEST);

    expect(mock.calls.map((c) => c.url)).toEqual(
      SDK_ENDPOINTS.map((e) => `${DEFAULT_BASE_URL}${e.path}`)
    );
  });

  test("forwards the consent artifact when provided", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    await client.getClassXMarksheet({
      ...BASE_REQUEST,
      consentArtifact: {
        consent: {
          consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
          timestamp: "2024-01-01T00:00:00.000Z",
          dataConsumer: { id: "consumer" },
          dataProvider: { id: "provider" },
          purpose: { description: "Academic certificate verification" },
          user: { idType: "MOBILE", idNumber: "9876543210", mobile: "9876543210", email: "a@b.c" },
          data: { id: "data-id" },
          permission: {
            access: "read",
            dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-01-31T00:00:00.000Z" },
            frequency: { unit: "MONTH", value: 1, repeats: 1 },
          },
        },
        signature: { signature: "signed" },
      },
    });

    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.consentArtifact.consent.consentId).toBe("ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba");
    expect(body.consentArtifact.signature.signature).toBe("signed");
  });

  test("parses the JSON error envelope without retrying a 404", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getClassXIIMarksheet(BASE_REQUEST).catch((err: unknown) => err);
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

    const result = await client.getClassXIIMigrationCertificate(BASE_REQUEST);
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

    await client.getClassXProvisionalCertificate(BASE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getClassXIIMarksheet({ ...BASE_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(client.getClassXIIMarksheet({ ...BASE_REQUEST, clientId: "" })).rejects.toThrow(
      "clientId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getClassXIIMarksheet({ ...BASE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getClassXIIMarksheet(BASE_REQUEST)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/nios/v3/" });

    await client.getClassXMigrationCertificate(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe("https://example.test/nios/v3/ssmgr/certificate");
  });
});

describe("MCP tool handlers", () => {
  test("marksheet tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tool = createClassXIIMarksheetTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(BASE_INPUT);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/hscer/certificate`);
  });

  test("schema rejects a non-UUID transaction id", () => {
    expect(ClassXIIMarksheetInput.safeParse({ ...BASE_INPUT, txnId: "nope" }).success).toBe(false);
  });

  test("schema rejects an unsupported format", () => {
    expect(ClassXIIMarksheetInput.safeParse({ ...BASE_INPUT, format: "xml" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty fields", () => {
    expect(ClassXIIMarksheetInput.safeParse({ ...BASE_INPUT, unexpected: true }).success).toBe(
      false
    );
    expect(ClassXIIMarksheetInput.safeParse({ ...BASE_INPUT, apiKey: "" }).success).toBe(false);
    expect(ClassXIIMarksheetInput.safeParse({ ...BASE_INPUT, RROLL: "" }).success).toBe(false);
    expect(ClassXIIMarksheetInput.safeParse({ ...BASE_INPUT, FullName: "" }).success).toBe(false);
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createClassXIIMarksheetTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(BASE_INPUT)).rejects.toBeInstanceOf(ApiError);
  });
});
