import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  ApiError,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  HsbteClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  MarksheetInput,
  createMarksheetTool,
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

const CERT_PARAMS = {
  RROLL: "17001020013",
  SEM: "1 / First Year",
  FullName: "Sunil Kumar",
};

const CERTIFICATE_PAYLOAD = {
  language: "99",
  name: "Degree/ Diploma Marksheet",
  type: "DGMST",
  number: 1100044,
  issuedAt: "Haryana",
  issueDate: "01-01-2020",
  validFromDate: "01-01-2020",
  status: "A",
  IssuedBy: {
    Organization: {
      name: "Haryana State Board of Technical Education",
      code: "HSBTE",
      tin: "",
      uid: "",
      type: "CG",
      Address: { country: "IN", state: "Haryana", district: "" },
    },
  },
  IssuedTo: {
    Person: {
      uid: "",
      title: "",
      name: "Sunil Kumar",
      dob: "01-10-1988",
      swd: "PRAMOD KUMAR",
      swdIndicator: "S",
      motherName: "SUNITA DEVI",
      gender: "M",
      maritalStatus: "",
      disabilityStatus: "",
      category: "SC",
      religion: "",
      phone: "",
      email: "",
      Address: { country: "IN", state: "Haryana" },
      Photo: { format: "jpeg" },
    },
  },
  CertificateData: {
    School: { name: "HSBTE", code: "20020" },
    Examination: { name: "DIPLOMA", month: "MARCH", year: "2019" },
    Performance: {
      result: "PASS",
      marksTotal: "1000",
      marksMax: "1200",
      percentage: "83",
      cgpa: "8.3",
      cgpaMax: "10",
      grade: "A",
      resultDate: "02-05-2019",
      updateDate: "02-05-2019",
      Subjects: [
        {
          name: "ECONOMICS",
          code: "30",
          marksTheory: 70,
          marksMaxTheory: 100,
          marksPractical: 17,
          marksMaxPractical: 30,
          marksTotal: 87,
          marksMax: 130,
          gp: "8",
          gpMax: "10",
          grade: "A2",
        },
      ],
    },
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function pdfResponse(bytes: Uint8Array<ArrayBuffer>, status = 200): Response {
  return new Response(bytes, { status, headers: { "Content-Type": "application/pdf" } });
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
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /dgmst/certificate"]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["dgmst"]);
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe("/dgmst/certificate");
    }
    expect(findTool("hsbte_degree_diploma_marksheet")?.path).toBe("/dgmst/certificate");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/hsbte/v3");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("HsbteClient", () => {
  test("posts the marksheet request with auth headers and JSON body", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key-1", clientId: "client-1" });
    const result = await client.degreeDiplomaMarksheet({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });

    expect(result).toMatchObject({ type: "DGMST" });
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/dgmst/certificate`);
    expect(call?.headers.get(API_KEY_HEADER)).toBe("key-1");
    expect(call?.headers.get(CLIENT_ID_HEADER)).toBe("client-1");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });
  });

  test("honours a custom base url with a trailing slash", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const client = new HsbteClient({ fetch: mock.fetch, baseUrl: "https://example.test/hsbte/v3/" });
    await client.degreeDiplomaMarksheet({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });

    expect(mock.calls[0]?.url).toBe("https://example.test/hsbte/v3/dgmst/certificate");
  });

  test("returns PDF bytes when the response is application/pdf", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]);
    const mock = makeFetch([pdfResponse(bytes)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.degreeDiplomaMarksheet({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });

    expect(result).toBeInstanceOf(Uint8Array);
    expect(Array.from(result as Uint8Array)).toEqual([37, 80, 68, 70]);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(CERTIFICATE_PAYLOAD),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.degreeDiplomaMarksheet({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });

    expect(result).toMatchObject({ status: "A" });
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 then 502 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gatewy" }, 502),
      jsonResponse(CERTIFICATE_PAYLOAD),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.degreeDiplomaMarksheet({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });

    expect(result).toMatchObject({ number: 1100044 });
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "record_not_found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .degreeDiplomaMarksheet({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 400 invalid parameter response", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid_parameter", errorDescription: "Bad request" }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.degreeDiplomaMarksheet({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.degreeDiplomaMarksheet({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing txnId before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.degreeDiplomaMarksheet({
        txnId: "",
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
    ).rejects.toThrow("txnId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "bad\r\nX-Injected: 1", baseDelayMs: 1 });

    await expect(
      client.degreeDiplomaMarksheet({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path traversal attempt in the base url path", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/hsbte/../v3" });

    await expect(
      client.degreeDiplomaMarksheet({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
    ).rejects.toThrow("Unsafe request path");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(
      client.degreeDiplomaMarksheet({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("marksheet handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const tool = createMarksheetTool({ fetch: mock.fetch, apiKey: "key-1" });
    const parsed = tool.inputSchema.safeParse({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: CERT_PARAMS,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toMatchObject({ name: "Degree/ Diploma Marksheet" });
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get(API_KEY_HEADER)).toBe("key-1");
  });

  test("marksheet handler forwards per-call credentials", async () => {
    const mock = makeFetch([jsonResponse(CERTIFICATE_PAYLOAD)]);
    const tool = createMarksheetTool({ fetch: mock.fetch });
    const result = await tool.handler({
      txnId: TXN_ID,
      format: "pdf",
      apiKey: "call-key",
      clientId: "call-client",
      certificateParameters: CERT_PARAMS,
    });

    expect(result).toMatchObject({ type: "DGMST" });
    expect(mock.calls[0]?.headers.get(API_KEY_HEADER)).toBe("call-key");
    expect(mock.calls[0]?.headers.get(CLIENT_ID_HEADER)).toBe("call-client");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").certificateParameters.SEM).toBe("1 / First Year");
  });

  test("schema rejects missing required certificate parameters", () => {
    expect(
      MarksheetInput.safeParse({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: { RROLL: "17001020013" },
      }).success
    ).toBe(false);
    expect(
      MarksheetInput.safeParse({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
      }).success
    ).toBe(true);
  });

  test("schema rejects unknown properties and non-pdf formats", () => {
    expect(
      MarksheetInput.safeParse({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: CERT_PARAMS,
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      MarksheetInput.safeParse({
        txnId: TXN_ID,
        format: "json",
        certificateParameters: CERT_PARAMS,
      }).success
    ).toBe(false);
  });

  test("handler surfaces API errors from the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid_authentication" }, 401)]);
    const tool = createMarksheetTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      tool.handler({ txnId: TXN_ID, format: "pdf", certificateParameters: CERT_PARAMS })
    ).rejects.toBeInstanceOf(ApiError);
  });
});
