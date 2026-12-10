import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RajasthanStatisticsClient,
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

const PDF_TEXT = "%PDF-1.4 rajasthan statistics certificate";
const TXN_ID = "f7f1469c-29b0-4325-9dfc-c567200a70f7";
const BIRTH_PARAMS = {
  RegisNumber: "081290010000006003XX",
  DateofEvent: "01-01-2015",
  Year: "2015",
  Cert_Type: "Birth_Certificate",
};
const DEATH_PARAMS = { RegisNumber: "081290010000006003XX", DateofEvent: "02-02-2016", Year: "2016" };
const MARRIAGE_PARAMS = {
  RegisNumber: "081290010000006004YY",
  DateofEvent: "03-03-2017",
  Year: "2017",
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /btcer/certificate",
      "POST /dtcer/certificate",
      "POST /rmcer/certificate",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["btcer", "dtcer", "rmcer"]);
  });
});

describe("RajasthanStatisticsClient", () => {
  test("getBirthCertificate posts the JSON body and returns the certificate bytes", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new RajasthanStatisticsClient({ fetch, apiKey: "key-1", clientId: "client-1" });
    const result = await client.getBirthCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: BIRTH_PARAMS,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apisetu.gov.in/statisticsrajasthan/v3/btcer/certificate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBe("key-1");
    expect(calls[0]?.headers.get("X-APISETU-CLIENTID")).toBe("client-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: BIRTH_PARAMS,
    });
    expect(result.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
    expect(result.text).toBe(PDF_TEXT);
  });

  test("death and marriage endpoints target their own paths", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch });
    await client.getDeathCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEATH_PARAMS,
    });
    await client.getMarriageCertificate({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: MARRIAGE_PARAMS,
    });
    expect(calls.map((call) => call.url)).toEqual([
      "https://apisetu.gov.in/statisticsrajasthan/v3/dtcer/certificate",
      "https://apisetu.gov.in/statisticsrajasthan/v3/rmcer/certificate",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEATH_PARAMS,
    });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: MARRIAGE_PARAMS,
    });
  });

  test("omits optional body members that were not supplied", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch });
    await client.getBirthCertificate({ txnId: TXN_ID, format: "pdf" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ txnId: TXN_ID, format: "pdf" });
    expect(calls[0]?.headers.get("X-APISETU-APIKEY")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : pdf()
    );
    const client = new RajasthanStatisticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getMarriageCertificate({ txnId: TXN_ID, format: "pdf" });
    expect(calls).toHaveLength(2);
    expect(new TextDecoder().decode(result.bytes)).toBe(PDF_TEXT);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "service_unavailable" }, 503));
    const client = new RajasthanStatisticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getDeathCertificate({ txnId: TXN_ID, format: "pdf" })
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
    const client = new RajasthanStatisticsClient({ fetch, maxRetries: 3 });
    const error = await client
      .getBirthCertificate({ txnId: TXN_ID, format: "pdf" })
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
    const client = new RajasthanStatisticsClient({ fetch, maxRetries: 0 });
    const error = await client
      .getMarriageCertificate({ txnId: TXN_ID, format: "pdf" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch } = mockFetch(() => pdf());
    const client = new RajasthanStatisticsClient({
      fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(client.getBirthCertificate({ txnId: TXN_ID, format: "pdf" })).rejects.toThrow(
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
    const client = new RajasthanStatisticsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getDeathCertificate({ txnId: TXN_ID, format: "pdf" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and strips empty query values", () => {
    expect(() =>
      new RajasthanStatisticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/btcer/certificate")
    ).toThrow("Unsupported protocol");
    const client = new RajasthanStatisticsClient({ baseUrl: "https://example.test/v3/" });
    const url = client.buildUrl("btcer/certificate", { txn: TXN_ID, empty: "" });
    expect(url.toString()).toBe(`https://example.test/v3/btcer/certificate?txn=${TXN_ID}`);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /btcer/certificate",
      "POST /dtcer/certificate",
      "POST /rmcer/certificate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "pdf" }).success).toBe(true);
      expect(
        tool.inputSchema.safeParse({ txnId: TXN_ID, format: "pdf", unexpected: true }).success
      ).toBe(false);
      expect(tool.inputSchema.safeParse({ txnId: "nope", format: "pdf" }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ txnId: TXN_ID, format: "xml" }).success).toBe(false);
    }
    const birth = MCP_TOOLS.find((tool) => tool.operationId === "btcer");
    expect(
      birth?.inputSchema.safeParse({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: BIRTH_PARAMS,
      }).success
    ).toBe(true);
    expect(
      birth?.inputSchema.safeParse({
        txnId: TXN_ID,
        format: "pdf",
        certificateParameters: DEATH_PARAMS,
      }).success
    ).toBe(false);
  });

  test("get_birth_certificate handler executes the SDK call and encodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const tools = createMcpTools(new RajasthanStatisticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_birth_certificate");
    if (!tool) {
      throw new Error("get_birth_certificate tool missing");
    }
    const result = await tool.handler({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: BIRTH_PARAMS,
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
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: BIRTH_PARAMS,
    });
  });

  test("death and marriage handlers run against their own endpoints", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const server = createMcpServer(new RajasthanStatisticsClient({ fetch }));
    const death = await server.callTool("get_death_certificate", {
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: DEATH_PARAMS,
    });
    const marriage = await server.callTool("get_marriage_certificate", {
      txnId: TXN_ID,
      format: "pdf",
      certificateParameters: MARRIAGE_PARAMS,
    });
    expect(death.isError).toBeUndefined();
    expect(marriage.isError).toBeUndefined();
    expect(calls.map((call) => call.url)).toEqual([
      "https://apisetu.gov.in/statisticsrajasthan/v3/dtcer/certificate",
      "https://apisetu.gov.in/statisticsrajasthan/v3/rmcer/certificate",
    ]);
  });

  test("handler reports schema violations and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid_parameter" }, 400));
    const server = createMcpServer(new RajasthanStatisticsClient({ fetch }));
    const invalid = await server.callTool("get_birth_certificate", { txnId: TXN_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_birth_certificate", {
      txnId: TXN_ID,
      format: "pdf",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result while the catalogue stays complete", async () => {
    const server = createMcpServer(
      new RajasthanStatisticsClient({ fetch: mockFetch(() => pdf()).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toBe(
      "apisguru-apis-apisetu.gov.in-statisticsrajasthan-3.0.0-openapi"
    );
    expect(server.version).toBe("3.0.0");
  });
});
