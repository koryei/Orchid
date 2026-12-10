import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const PDF_TEXT = "%PDF-1.4 driving license certificate";
const XML_TEXT = "<Certificate><type>RVCER</type></Certificate>";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const DL_PARAMS = {
  dlno: "TN0119920009646",
  UID: "123412341234",
  FullName: "Sunil Kumar",
  DOB: "31-12-1980",
};
const RC_PARAMS = {
  reg_no: "DL01AA0101",
  chasis_no: "MBLKC12EFBGJ08420",
  UID: "123412341234",
  FullName: "Sunil Kumar",
};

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

function xml(text = XML_TEXT, status = 200): Response {
  return new Response(text, {
    status,
    headers: { "Content-Type": "application/xml" },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /drvlc/certificate",
      "POST /rvcer/certificate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("downloadDrivingLicense posts the JSON body and returns the certificate bytes", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new OrchidClient({ fetch, apiKey: "key-1", clientId: "client-1" });
    const result = await client.downloadDrivingLicense({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DL_PARAMS,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apisetu.gov.in/transportld/v3/drvlc/certificate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(calls[0]?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DL_PARAMS,
    });
    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
  });

  test("downloadVehicleRegistration targets /rvcer/certificate and decodes XML", async () => {
    const { fetch, calls } = mockFetch(() => xml());
    const client = createClient({ fetch });
    const result = await client.downloadVehicleRegistration({
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: RC_PARAMS,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apisetu.gov.in/transportld/v3/rvcer/certificate");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "xml",
      certificateParameters: RC_PARAMS,
    });
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBeNull();
    expect(result.contentType).toBe("application/xml");
    expect(new TextDecoder().decode(result.bytes)).toBe(XML_TEXT);
  });

  test("omits optional body members that were not supplied", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch });
    await client.downloadVehicleRegistration({ txnId: TXN_ID, format: "pdf" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ txnId: TXN_ID, format: "pdf" });
  });

  test("forwards the consent artifact when provided", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch });
    const consentArtifact = {
      consent: {
        consentId: "ea9c43aa-7f5a-4bf3-a0be-e1caa24737ba",
        timestamp: "2024-01-01T00:00:00.000Z",
        dataConsumer: { id: "consumer" },
        dataProvider: { id: "provider" },
        purpose: { description: "certificate verification" },
        user: { idType: "AADHAAR", idNumber: "123412341234", mobile: "9999999999", email: "a@b.c" },
        data: { id: "data" },
        permission: {
          access: "read",
          dateRange: { from: "2024-01-01T00:00:00.000Z", to: "2024-02-01T00:00:00.000Z" },
          frequency: { unit: "MONTH", value: 1, repeats: 1 },
        },
      },
      signature: { signature: "sig" },
    };
    await client.downloadDrivingLicense({ txnId: TXN_ID, format: "pdf", consentArtifact });
    expect(JSON.parse(calls[0]?.body ?? "{}").consentArtifact).toEqual(consentArtifact);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : pdf()
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.downloadDrivingLicense({ txnId: TXN_ID, format: "pdf" });
    expect(calls).toHaveLength(2);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .downloadDrivingLicense({ txnId: TXN_ID, format: "pdf" })
      .catch((err: unknown) => err);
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
    const error = await client
      .downloadVehicleRegistration({ txnId: TXN_ID, format: "pdf" })
      .catch((err: unknown) => err);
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
    const error = await client
      .downloadDrivingLicense({ txnId: TXN_ID, format: "pdf" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => pdf());
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(
      client.downloadDrivingLicense({ txnId: TXN_ID, format: "pdf" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
      client.downloadDrivingLicense({ txnId: TXN_ID, format: "pdf" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(
      client.downloadDrivingLicense({ txnId: TXN_ID, format: "pdf" })
    ).rejects.toThrow("timeout");
  });

  test("buildUrl rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/drvlc/certificate")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test/v3/" });
    const url = client.buildUrl("rvcer/certificate", { txn: TXN_ID, empty: "" });
    expect(url.toString()).toBe(`https://example.test/v3/rvcer/certificate?txn=${TXN_ID}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /drvlc/certificate",
      "POST /rvcer/certificate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "pdf" }).success).toBe(true);
      expect(
        tool.inputSchema.safeParse({ txnId: TXN_ID, format: "pdf", unexpected: true }).success
      ).toBe(false);
      expect(tool.inputSchema.safeParse({ txnId: "nope", format: "pdf" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "json" }).success).toBe(false);
    }
  });

  test("download_driving_license handler executes the SDK call and encodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "download_driving_license");
    if (!tool) {
      throw new Error("download_driving_license tool missing");
    }
    const result = await tool.handler({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DL_PARAMS,
    });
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
  });

  test("download_vehicle_registration handler reports schema violations and HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_parameter" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("download_vehicle_registration", { txnId: TXN_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("download_vehicle_registration", {
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: RC_PARAMS,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => pdf()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-apisetu.gov.in-transportld-3.0.0-openapi");
  });
});
