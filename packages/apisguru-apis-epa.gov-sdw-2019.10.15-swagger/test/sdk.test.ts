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
  body?: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const systemsPayload = {
  Results: {
    Message: "Success",
    Version: "v2016-02-02 14",
    QueryRows: "1",
    IndianCountryRows: "0",
    SVRows: "0",
    CVRows: "0",
    V3Rows: "0",
    FEARows: "0",
    InfFEARows: "0",
    INSPRows: "0",
    BadSystemIDs: "",
    QueryID: "245",
    PageNo: "1",
    WaterSystems: [{ PWSId: "VA0033235", PWSName: "ARBOR CHRISTIAN HOME", StateCode: "VA" }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /sdw_rest_services.get_download",
      "POST /sdw_rest_services.get_download",
      "GET /sdw_rest_services.get_qid",
      "POST /sdw_rest_services.get_qid",
      "GET /sdw_rest_services.get_systems",
      "POST /sdw_rest_services.get_systems",
      "GET /sdw_rest_services.metadata",
      "POST /sdw_rest_services.metadata",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSystems forwards filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(systemsPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getSystems({ p_st: "VA", p_systyp: "CWS", responseset: 50 });
    expect(result.Results?.QueryID).toBe("245");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://echodata.epa.gov");
    expect(url.pathname).toBe("/echo/sdw_rest_services.get_systems");
    expect(url.searchParams.get("p_st")).toBe("VA");
    expect(url.searchParams.get("p_systyp")).toBe("CWS");
    expect(url.searchParams.get("responseset")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postSystems sends a form-encoded body and no query string", async () => {
    const { fetch, calls } = mockFetch(() => json(systemsPayload));
    const client = createClient({ fetch });
    await client.postSystems({ p_st: "VA", p_health: "Y", qcolumns: "1,2,3" });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(new URL(call?.url ?? "").search).toBe("");
    const body = new URLSearchParams(call?.body ?? "");
    expect(body.get("p_st")).toBe("VA");
    expect(body.get("p_health")).toBe("Y");
    expect(body.get("qcolumns")).toBe("1,2,3");
  });

  test("getQid requires qid and forwards pagination and sorting", async () => {
    const payload = { Results: { Message: "Success", QueryID: "245", PageNo: "2", QueryRows: "1" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getQid({ qid: "245", pageno: 2, newsort: 3, descending: "Y" });
    expect(result.Results?.PageNo).toBe("2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/echo/sdw_rest_services.get_qid");
    expect(url.searchParams.get("qid")).toBe("245");
    expect(url.searchParams.get("pageno")).toBe("2");
    expect(url.searchParams.get("newsort")).toBe("3");
    expect(url.searchParams.get("descending")).toBe("Y");
  });

  test("postQid posts the qid form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success", QueryID: "9" } }));
    const client = new OrchidClient({ fetch });
    await client.postQid({ qid: "9", output: "JSON" });
    expect(calls[0]?.method).toBe("POST");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("qid")).toBe("9");
    expect(body.get("output")).toBe("JSON");
  });

  test("getDownload returns the raw CSV body", async () => {
    const csv = "PWSID,PWSNAME\nVA0033235,ARBOR CHRISTIAN HOME\n";
    const { fetch, calls } = mockFetch(() => new Response(csv, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const text = await client.getDownload({ qid: "245", output: "CSV" });
    expect(text).toBe(csv);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("qid")).toBe("245");
    expect(url.searchParams.get("output")).toBe("CSV");
  });

  test("postDownload returns the raw CSV body from a form post", async () => {
    const { fetch, calls } = mockFetch(() => new Response("PWSID\n", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.postDownload({ qid: "7" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("qid=7");
  });

  test("metadata returns result columns and omits empty parameters", async () => {
    const payload = {
      Results: {
        Message: "Success",
        ResultColumns: [
          { ColumnID: "1", ColumnName: "PWSID", DataType: "STRING", DataLength: "9", ObjectName: "PWSId", Description: "id" },
        ],
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getMetadata({ callback: "" });
    expect(result.Results?.ResultColumns?.[0]?.ObjectName).toBe("PWSId");
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("postMetadata honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.postMetadata({ output: "XML" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/sdw_rest_services.metadata");
    expect(calls[0]?.body).toBe("output=XML");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(systemsPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSystems({ p_st: "VA" })).resolves.toEqual(systemsPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMetadata().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad query" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getQid({ qid: "0" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSystems()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSystems({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sdw_rest_services.metadata")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getMetadata()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /sdw_rest_services.get_systems",
      "POST /sdw_rest_services.get_systems",
      "GET /sdw_rest_services.get_qid",
      "POST /sdw_rest_services.get_qid",
      "GET /sdw_rest_services.get_download",
      "POST /sdw_rest_services.get_download",
      "GET /sdw_rest_services.metadata",
      "POST /sdw_rest_services.metadata",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_systems handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(systemsPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_systems");
    if (!tool) {
      throw new Error("get_systems tool missing");
    }
    const result = await tool.handler({ p_st: "VA" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("VA0033235");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("p_st")).toBe("VA");
  });

  test("get_qid handler validates input and forwards cursor parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success", QueryID: "245" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_qid", { pageno: 2 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_qid", { qid: "245", pageno: 3, descending: "N" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("qid")).toBe("245");
    expect(url.searchParams.get("pageno")).toBe("3");
    expect(url.searchParams.get("descending")).toBe("N");
  });

  test("post_download handler returns CSV text and rejects an invalid output flag", async () => {
    const { fetch, calls } = mockFetch(() => new Response("PWSID\nVA0033235\n", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("post_download", { qid: "1", output: "JSON" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("post_download", { qid: "245" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("PWSID\nVA0033235\n");
    expect(calls[0]?.method).toBe("POST");
  });

  test("metadata handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("post_metadata", { output: "JSON" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
