import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  DEFAULT_BASE_URL,
  ApiError,
  DgftSdkClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ImporterExporterDetailsInput,
  MCP_TOOLS,
  createImporterExporterDetailsTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const IEC = "CGRPK3746C";

const BASE_REQUEST = {
  apiKey: "test-api-key",
  clientId: "test-client-id",
  iec: IEC,
};

const SAMPLE_RECORD = {
  iec: IEC,
  entityName: "Mukund's IEC",
  addressLine1: "Noida",
  addressLine2: "",
  city: "Bokaro",
  state: "JHARKHAND",
  pin: "827012",
  iecIssueDate: "8062020",
  exporterType: "1",
  pan: "CGRPK3746CFT001",
  iecStatus: "0",
  iecModificationDate: "",
  dataAsOn: "2024-01-01T00:00:00.000Z",
  natureOfConcern: "1",
  branch: [
    { branchCode: "1", badd1: "Bokaro", badd2: "", city: "Bokaro", state: "JHARKHAND", pin: "827012" },
  ],
  directors: [{ name: "Mukund's IEC" }],
};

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
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected_call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /v1/iec/{iec}"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Importer-Exporter Code Verification API");
  });

  test("MCP_TOOLS exposes a schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe("/v1/iec/{iec}");
    }
    expect(findTool("get_importer_exporter_details")?.path).toBe("/v1/iec/{iec}");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://apisetu.gov.in/dgft");
    expect(index.API_KEY_HEADER).toBe("X-APISETU-APIKEY");
    expect(index.CLIENT_ID_HEADER).toBe("X-APISETU-CLIENTID");
  });
});

describe("DgftSdkClient", () => {
  test("issues a GET to the IEC path with auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getImporterExporterDetails(BASE_REQUEST);

    expect(result.status).toBe(200);
    expect(result.data.iec).toBe(IEC);
    expect(result.data.entityName).toBe("Mukund's IEC");
    expect(result.data.branch[0]?.pin).toBe("827012");
    expect(result.data.directors[0]?.name).toBe("Mukund's IEC");

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/v1/iec/${IEC}`);
    expect(call?.headers.get("x-apisetu-apikey")).toBe("test-api-key");
    expect(call?.headers.get("x-apisetu-clientid")).toBe("test-client-id");
    expect(call?.headers.get("accept")).toBe("application/json");
  });

  test("percent-encodes the IEC path segment", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = new DgftSdkClient({ fetch: mock.fetch });

    await client.getImporterExporterDetails({ ...BASE_REQUEST, iec: "A B#1" });
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/v1/iec/A%20B%231`);
  });

  test("parses the JSON error envelope", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "record_not_found", errorDescription: "No record found" }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getImporterExporterDetails(BASE_REQUEST).catch((err: unknown) => err);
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
      jsonResponse({ error: "service_unavailable" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_RECORD),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.getImporterExporterDetails(BASE_REQUEST);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "service_unavailable" }, 503),
      jsonResponse({ error: "bad_gateway" }, 502),
      jsonResponse(SAMPLE_RECORD),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await client.getImporterExporterDetails(BASE_REQUEST);
    expect(mock.calls.length).toBe(3);
  });

  test("aborts a hanging request after the timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.getImporterExporterDetails(BASE_REQUEST)).rejects.toThrow();
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getImporterExporterDetails({ ...BASE_REQUEST, apiKey: "" })).rejects.toThrow(
      "apiKey is required"
    );
    await expect(
      client.getImporterExporterDetails({ ...BASE_REQUEST, clientId: "" })
    ).rejects.toThrow("clientId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty or unsafe IEC value", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getImporterExporterDetails({ ...BASE_REQUEST, iec: "" })).rejects.toThrow(
      "iec is required"
    );
    await expect(
      client.getImporterExporterDetails({ ...BASE_REQUEST, iec: "../../etc/passwd" })
    ).rejects.toThrow("Unsafe IEC value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getImporterExporterDetails({ ...BASE_REQUEST, apiKey: "k\r\nX-Injected: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getImporterExporterDetails(BASE_REQUEST)).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("joins a trailing-slash base path correctly", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/dgft/" });

    await client.getImporterExporterDetails(BASE_REQUEST);
    expect(mock.calls[0]?.url).toBe(`https://example.test/dgft/v1/iec/${IEC}`);
  });

  test("returns empty data when the publisher answers with an empty body", async () => {
    const mock = makeFetch([new Response("", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });

    const result = await client.getImporterExporterDetails(BASE_REQUEST);
    expect(result.status).toBe(200);
    expect(Object.keys(result.data).length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECORD)]);
    const tool = createImporterExporterDetailsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(BASE_REQUEST);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.iec).toBe(IEC);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/v1/iec/${IEC}`);
  });

  test("schema rejects non-alphanumeric IEC values", () => {
    expect(ImporterExporterDetailsInput.safeParse({ ...BASE_REQUEST, iec: "AB-CD" }).success).toBe(
      false
    );
    expect(ImporterExporterDetailsInput.safeParse({ ...BASE_REQUEST, iec: "" }).success).toBe(false);
  });

  test("schema rejects unknown properties and empty credentials", () => {
    expect(
      ImporterExporterDetailsInput.safeParse({ ...BASE_REQUEST, unexpected: true }).success
    ).toBe(false);
    expect(ImporterExporterDetailsInput.safeParse({ ...BASE_REQUEST, apiKey: "" }).success).toBe(
      false
    );
    expect(ImporterExporterDetailsInput.safeParse({ ...BASE_REQUEST, clientId: "" }).success).toBe(
      false
    );
  });

  test("handler surfaces API errors", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "invalid parameter", errorDescription: "Bad request" }, 400),
    ]);
    const tool = createImporterExporterDetailsTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler(BASE_REQUEST)).rejects.toBeInstanceOf(ApiError);
  });
});
