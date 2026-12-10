import { describe, expect, test } from "bun:test";
import {
  ApiError,
  API_PATHS,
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

function bodyToString(body: BodyInit | null | undefined): string {
  if (body === null || body === undefined) {
    return "";
  }
  if (typeof body === "string") {
    return body;
  }
  if (body instanceof URLSearchParams) {
    return body.toString();
  }
  return "";
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: bodyToString(init?.body) });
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

const EXPECTED_ENDPOINTS = [
  "GET /case_rest_services.get_case_info",
  "POST /case_rest_services.get_case_info",
  "GET /case_rest_services.get_case_report",
  "POST /case_rest_services.get_case_report",
  "GET /case_rest_services.get_cases",
  "POST /case_rest_services.get_cases",
  "GET /case_rest_services.get_cases_from_facility",
  "POST /case_rest_services.get_cases_from_facility",
  "GET /case_rest_services.get_crcase_report",
  "POST /case_rest_services.get_crcase_report",
  "GET /case_rest_services.get_download",
  "POST /case_rest_services.get_download",
  "GET /case_rest_services.get_facilities_from_case",
  "POST /case_rest_services.get_facilities_from_case",
  "GET /case_rest_services.get_map",
  "POST /case_rest_services.get_map",
  "GET /case_rest_services.get_qid",
  "POST /case_rest_services.get_qid",
  "GET /case_rest_services.metadata",
  "POST /case_rest_services.metadata",
  "GET /rest_lookups.icis_law_sections",
  "POST /rest_lookups.icis_law_sections",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(EXPECTED_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getCases sends ECHO query parameters and decodes the Results container", async () => {
    const payload = { Results: { Message: "Success", QueryID: "245", QueryRows: "1", Cases: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getCases({ p_state: "VA", responseset: 50, output: "JSON" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://echodata.epa.gov");
    expect(url.pathname).toBe("/echo/case_rest_services.get_cases");
    expect(url.searchParams.get("p_state")).toBe("VA");
    expect(url.searchParams.get("responseset")).toBe("50");
    expect(url.searchParams.get("output")).toBe("JSON");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("postCases sends a form-encoded body with the parameter bag", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = createClient({ fetch });
    await client.postCases({ p_region: "03", p_civil_criminal_indicator: "CR" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("p_region")).toBe("03");
    expect(body.get("p_civil_criminal_indicator")).toBe("CR");
  });

  test("getDownload returns the raw CSV text body", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("CaseNumber,CaseName\n05-200021274,ACME\n", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const csv = await client.getDownload({ qid: "245" });
    expect(csv).toContain("05-200021274,ACME");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("qid")).toBe("245");
    expect(calls[0]?.headers.get("Accept")).toContain("text/csv");
  });

  test("getMetadata and getIcisLawSections hit their own service paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = new OrchidClient({ fetch });
    await client.getMetadata();
    await client.getIcisLawSections({ search_term: "Clean Water", sort_order: 1 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/echo/case_rest_services.metadata");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/echo/rest_lookups.icis_law_sections");
    expect(second.searchParams.get("search_term")).toBe("Clean Water");
    expect(second.searchParams.get("sort_order")).toBe("1");
  });

  test("getCasesFromFacility and getFacilitiesFromCase forward the required p_id", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Results: {} } }));
    const client = new OrchidClient({ fetch });
    await client.getCasesFromFacility({ p_id: "110020837601" });
    await client.postFacilitiesFromCase({ p_id: "05-200021274" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("p_id")).toBe("110020837601");
    expect(calls[0]?.url).toContain(API_PATHS.casesFromFacility);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("p_id")).toBe("05-200021274");
    expect(calls[1]?.url).toContain(API_PATHS.facilitiesFromCase);
  });

  test("getMap encodes bounding-box coordinates and getQidResults paginates", async () => {
    const { fetch, calls } = mockFetch(() => json({ MapOutput: { QueryID: "245", MapData: [] } }));
    const client = new OrchidClient({ fetch });
    await client.getMap({ qid: "245", c1_lat: 38.9, c1_long: -77.1, tablelist: "Y" });
    await client.getQidResults({ qid: "245", pageno: 2, descending: "Y", newsort: 3 });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.get("c1_lat")).toBe("38.9");
    expect(first.searchParams.get("tablelist")).toBe("Y");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/echo/case_rest_services.get_qid");
    expect(second.searchParams.get("pageno")).toBe("2");
    expect(second.searchParams.get("descending")).toBe("Y");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Results: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCaseInfo()).resolves.toEqual({ Results: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCrCaseReport().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCaseReport({ p_id: "05-200021274" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCases({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(API_PATHS.cases)).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.getCases()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_cases handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Results: { Message: "Success", QueryID: "245" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_cases");
    if (!tool) {
      throw new Error("get_cases tool missing");
    }
    const result = await tool.handler({ p_state: "VA" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Results":{"Message":"Success","QueryID":"245"}}');
  });

  test("download handler returns the CSV text in the content block", async () => {
    const { fetch } = mockFetch(() => new Response("CaseNumber\n05-200021274\n", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_download", { qid: "245" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("05-200021274");
    const missingQid = await server.callTool("get_download", {});
    expect(missingQid.isError).toBe(true);
  });

  test("get_case_report validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_case_report", { p_fac_zip: "abc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_case_report", { p_id: "05-200021274" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-epa.gov-case-1.0.0-swagger");
  });
});
